import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { calculateJwkThumbprint, exportJWK, generateKeyPair } from 'jose';

async function main() {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
  const privateJwk = await exportJWK(privateKey);
  const publicJwk = await exportJWK(publicKey);

  // Unique kid per key, so clients refetch the JWKS after a rotation
  const metadata = { use: 'sig', alg: 'RS256', kid: await calculateJwkThumbprint(publicJwk) };
  Object.assign(privateJwk, metadata);
  Object.assign(publicJwk, metadata);

  const privatePath = process.env.OIDC_PRIVATE_JWK_PATH ?? './secrets/oidc-private.jwk.json';
  const publicPath = process.env.OIDC_PUBLIC_JWKS_PATH ?? './secrets/oidc-jwks.json';
  mkdirSync(dirname(privatePath), { recursive: true });
  mkdirSync(dirname(publicPath), { recursive: true });
  writeFileSync(privatePath, JSON.stringify(privateJwk, null, 2), { mode: 0o600 });
  writeFileSync(publicPath, JSON.stringify({ keys: [publicJwk] }, null, 2));
  console.warn(`JWKS generated (kid: ${metadata.kid})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
