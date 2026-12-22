import { createHash, randomBytes } from 'crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  createLocalJWKSet,
  decodeProtectedHeader,
  exportJWK,
  generateKeyPair,
  jwtVerify,
} from 'jose';
import * as request from 'supertest';

const REDIRECT_URI = 'http://localhost:3001/auth/sso/callback';
const CLIENT_ID = 'demo-project-a-api';
const USER = { id: 'user-1', email: 'user@sso.local', username: 'user', status: 'active' };
const PASSWORD = randomBytes(12).toString('hex');
const KID = 'e2e-signing-key';

/** In-memory replacement for the PostgreSQL adapter; everything above it is the real code. */
class MemoryOidcAdapterService {
  private readonly store = new Map<string, any>();

  createAdapter(model: string): any {
    const { store } = this;
    const key = (id: string) => `${model}:${id}`;
    return {
      upsert: async (id: string, payload: any) => void store.set(key(id), payload),
      find: async (id: string) => store.get(key(id)),
      findByUid: async (uid: string) =>
        [...store].find(([k, v]) => k.startsWith(`${model}:`) && v.uid === uid)?.[1],
      findByUserCode: async () => undefined,
      destroy: async (id: string) => void store.delete(key(id)),
      revokeByGrantId: async () => undefined,
      consume: async (id: string) => void (store.get(key(id)).consumed = Date.now()),
    };
  }
}

describe('OIDC flow e2e', () => {
  const originalEnv = { ...process.env };
  const dir = mkdtempSync(join(tmpdir(), 'sso-e2e-'));
  let app: NestExpressApplication | undefined;
  const server = () => app!.getHttpServer();

  async function startApp(env: Record<string, string> = {}) {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      SSO_LOGIN_PRIMARY_URL: 'postgresql://unused:5432/unused',
      MONGODB_AUDIT_URL: 'mongodb://unused:27017/unused',
      OIDC_ISSUER: 'http://localhost:3000',
      SESSION_SECRET: randomBytes(32).toString('hex'),
      OIDC_COOKIE_KEYS: randomBytes(16).toString('hex'),
      OIDC_PRIVATE_JWK_PATH: join(dir, 'key.json'),
      SSO_RATE_LIMIT_ENABLED: 'true',
      SSO_RATE_LIMIT_TTL: '60000',
      SSO_RATE_LIMIT_SHORT_LIMIT: '20',
      SSO_RATE_LIMIT_LOGIN_LIMIT: '3',
      SSO_RATE_LIMIT_TOKEN_LIMIT: '4',
      ...env,
    });

    // Environment variables are validated on import, so load a fresh copy of the app every time
    jest.resetModules();
    const { Test } = await import('@nestjs/testing');
    const { AuditRepository } = await import('../../src/audit/audit.repository');
    const { PasswordService } = await import('../../src/auth/password.service');
    const { ClientsRepository } = await import('../../src/clients/clients.repository');
    const { HttpExceptionFilter } = await import('../../src/common/filters/http-exception.filter');
    const { OidcAdapterService } = await import('../../src/oidc/oidc-adapter.service');
    const { OidcModule } = await import('../../src/oidc/oidc.module');
    const { BruteForceProtectionService } =
      await import('../../src/security/brute-force-protection.service');
    const { UsersRepository } = await import('../../src/users/users.repository');

    const user = { ...USER, password_hash: await new PasswordService().hash(PASSWORD) };
    const client = {
      client_id: CLIENT_ID,
      name: 'Demo A',
      redirect_uris: [REDIRECT_URI],
      post_logout_redirect_uris: [],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      scopes: ['openid', 'profile', 'email', 'offline_access'],
      token_endpoint_auth_method: 'none',
      require_pkce: true,
    };

    const moduleRef = await Test.createTestingModule({ imports: [OidcModule] })
      .overrideProvider(OidcAdapterService)
      .useValue(new MemoryOidcAdapterService())
      .overrideProvider(ClientsRepository)
      .useValue({ listActiveOidcClients: async () => [client] })
      .overrideProvider(UsersRepository)
      .useValue({
        findByEmail: async (email: string) => (email === user.email ? user : undefined),
        findById: async () => user,
      })
      .overrideProvider(BruteForceProtectionService)
      .useValue({ isLockedOut: async () => false, checkAndRecord: async () => undefined })
      .overrideProvider(AuditRepository)
      .useValue({ insert: async () => undefined })
      .compile();

    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 0));
    app.setBaseViewsDir(join(process.cwd(), 'src', 'oidc', 'views'));
    app.setViewEngine('hbs');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.listen(0);
  }

  const login = (uid: string, headers: Record<string, string> = {}) =>
    request(server())
      .post(`/oidc/interaction/${uid}/login`)
      .set({ Accept: 'text/html', ...headers })
      .type('form')
      .send({ email: USER.email, password: 'wrong' });

  const token = () =>
    request(server())
      .post('/oauth/token')
      .type('form')
      .send({ grant_type: 'authorization_code', client_id: CLIENT_ID, code: 'invalid' });

  beforeAll(async () => {
    const { privateKey } = await generateKeyPair('RS256', { extractable: true });
    const jwk = { ...(await exportJWK(privateKey)), kid: KID, use: 'sig', alg: 'RS256' };
    writeFileSync(join(dir, 'key.json'), JSON.stringify(jwk));
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    process.env = { ...originalEnv };
  });

  afterAll(() => rmSync(dir, { recursive: true }));

  it('signs id_tokens with the configured key and publishes only its public part', async () => {
    await startApp();
    const agent = request.agent(server());
    const path = (res: request.Response) => {
      const url = new URL(res.headers.location, 'http://localhost');
      return url.pathname + url.search;
    };

    const verifier = randomBytes(32).toString('base64url');
    const start = await agent.get('/oauth/authorize').query({
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: 'openid email',
      state: 'state-1',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    });
    expect(start.status).toBe(303);

    const loggedIn = await agent
      .post(`${path(start)}/login`)
      .type('form')
      .send({ email: USER.email, password: PASSWORD });
    expect(loggedIn.status).toBe(303);

    const consent = await agent.get(path(loggedIn));
    const confirmed = await agent.post(`${path(consent)}/confirm`);
    const callback = await agent.get(path(confirmed));
    expect(callback.headers.location).toContain(REDIRECT_URI);
    const code = new URL(callback.headers.location).searchParams.get('code');

    const tokens = await agent.post('/oauth/token').type('form').send({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code,
      code_verifier: verifier,
    });
    expect(tokens.status).toBe(200);

    const jwks = (await agent.get('/oauth/jwks')).body;
    expect(jwks.keys.map((key: any) => key.kid)).toEqual([KID]);
    expect(jwks.keys[0]).not.toHaveProperty('d');

    expect(decodeProtectedHeader(tokens.body.id_token).kid).toBe(KID);
    const { payload } = await jwtVerify(tokens.body.id_token, createLocalJWKSet(jwks), {
      issuer: 'http://localhost:3000',
      audience: CLIENT_ID,
    });
    expect(payload.sub).toBe(USER.id);
  });

  it('fails to start when the signing key is missing', async () => {
    await expect(startApp({ OIDC_PRIVATE_JWK_PATH: join(dir, 'missing.json') })).rejects.toThrow(
      /Cannot load OIDC signing key/,
    );
  });

  it('limits login attempts per IP and ignores spoofed X-Forwarded-For', async () => {
    await startApp();
    for (let i = 0; i < 3; i++) expect((await login(`uid-${i}`)).status).toBe(401);

    const blocked = await login('uid-x', { 'X-Forwarded-For': '203.0.113.9' });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.text).toContain('Thao tác quá nhanh');

    // Changing the case or adding a slash must not open a new bucket
    const variant = await request(server()).post('/OIDC/interaction/uid-y/LOGIN/');
    expect(variant.status).toBe(429);
  });

  it('counts clients separately behind a trusted proxy', async () => {
    await startApp({ TRUST_PROXY: '1' });
    for (let i = 0; i < 3; i++) await login('uid', { 'X-Forwarded-For': '203.0.113.1' });

    expect((await login('uid', { 'X-Forwarded-For': '203.0.113.1' })).status).toBe(429);
    expect((await login('uid', { 'X-Forwarded-For': '203.0.113.2' })).status).toBe(401);
  });

  it('limits the token endpoint but not JWKS or discovery', async () => {
    await startApp();
    for (let i = 0; i < 4; i++) expect((await token()).status).toBe(400);

    const blocked = await token();
    expect(blocked.status).toBe(429);
    expect(blocked.body.statusCode).toBe(429);

    for (let i = 0; i < 25; i++) {
      expect((await request(server()).get('/oauth/jwks')).status).toBe(200);
    }
    const discovery = await request(server()).get('/.well-known/openid-configuration');
    expect(discovery.status).toBe(200);
  });

  it('can be disabled with SSO_RATE_LIMIT_ENABLED=false', async () => {
    await startApp({ SSO_RATE_LIMIT_ENABLED: 'false' });
    for (let i = 0; i < 6; i++) expect((await login('uid')).status).toBe(401);
  });
});
