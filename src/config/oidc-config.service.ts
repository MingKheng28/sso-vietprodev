import { readFileSync } from 'fs';
import { Injectable } from '@nestjs/common';
import type { JWK } from 'oidc-provider';

@Injectable()
export class OidcConfigService {
  get issuer() {
    return process.env.OIDC_ISSUER ?? 'http://localhost:3000';
  }

  get accessTokenTtl() {
    return Number(process.env.OIDC_ACCESS_TOKEN_TTL ?? 900);
  }

  get refreshTokenTtl() {
    return Number(process.env.OIDC_REFRESH_TOKEN_TTL ?? 2592000);
  }

  get cookieKeys() {
    return (process.env.OIDC_COOKIE_KEYS ?? 'dev-cookie-key').split(',').filter(Boolean);
  }

  /**
   * Private signing keys. Accepts a single JWK or a JWKS ({ "keys": [...] }); the first key signs,
   * the others are only published, which allows key rotation.
   *
   * Throws when no usable key exists: without `jwks`, oidc-provider silently falls back to a
   * development key that is public, so anyone could forge tokens.
   */
  get signingJwks(): { keys: JWK[] } {
    const path = process.env.OIDC_PRIVATE_JWK_PATH ?? './secrets/oidc-private.jwk.json';

    let parsed: any; // untrusted JSON, validated below
    try {
      parsed = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e: any) {
      // Never include the original message: JSON.parse errors quote the file content
      const reason = e.code ?? 'invalid JSON';
      throw new Error(
        `Cannot load OIDC signing key from "${path}" (${reason}). Run "npm run jwks:generate" or set OIDC_PRIVATE_JWK_PATH.`,
      );
    }

    const keys: any[] = Array.isArray(parsed?.keys) ? parsed.keys : [parsed];
    if (keys.length === 0 || !keys.every((key) => key?.kty && key.d)) {
      throw new Error(`OIDC signing key file "${path}" must contain only private asymmetric JWKs.`);
    }
    return { keys };
  }
}
