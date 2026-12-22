import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { OidcConfigService } from '../../src/config/oidc-config.service';

describe('OidcConfigService.signingJwks', () => {
  const originalPath = process.env.OIDC_PRIVATE_JWK_PATH;
  const dir = mkdtempSync(join(tmpdir(), 'sso-jwk-'));
  const file = join(dir, 'key.json');
  const load = (content: string) => {
    writeFileSync(file, content);
    return new OidcConfigService().signingJwks;
  };

  beforeEach(() => {
    process.env.OIDC_PRIVATE_JWK_PATH = file;
  });

  afterAll(() => {
    rmSync(dir, { recursive: true });
    if (originalPath === undefined) delete process.env.OIDC_PRIVATE_JWK_PATH;
    else process.env.OIDC_PRIVATE_JWK_PATH = originalPath;
  });

  it('wraps a single private JWK', () => {
    const key = { kty: 'RSA', kid: 'a', d: 'x' };
    expect(load(JSON.stringify(key))).toEqual({ keys: [key] });
  });

  it('keeps the key order of a JWKS', () => {
    const keys = [
      { kty: 'RSA', kid: 'new', d: 'x' },
      { kty: 'RSA', kid: 'old', d: 'y' },
    ];
    expect(load(JSON.stringify({ keys }))).toEqual({ keys });
  });

  it('refuses to start without a key file', () => {
    process.env.OIDC_PRIVATE_JWK_PATH = join(dir, 'missing.json');
    expect(() => new OidcConfigService().signingJwks).toThrow(/ENOENT.*jwks:generate/);
  });

  it.each([
    ['a public key', '{"kty":"RSA","n":"x"}'],
    ['a symmetric key', '{"kty":"oct","k":"x"}'],
    ['an empty JWKS', '{"keys":[]}'],
    ['null', 'null'],
  ])('rejects %s', (_name, content) => {
    expect(() => load(content)).toThrow(/private asymmetric/);
  });

  it('does not leak the file content when the JSON is invalid', () => {
    let message = '';
    try {
      load('{"d": TOPSECRET}');
    } catch (e: any) {
      message = e.message;
    }
    expect(message).toMatch(/invalid JSON/);
    expect(message).not.toMatch(/TOPSECRET/);
  });
});
