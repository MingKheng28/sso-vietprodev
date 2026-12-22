# Contributing

Cảm ơn bạn đã quan tâm! / Thanks for your interest!

## Workflow

1. Fork & tạo branch từ `develop`: `feat/<name>`, `fix/<name>`, `chore/<name>`
2. Commit theo [Conventional Commits](https://www.conventionalcommits.org/): `feat(auth): add ...`
3. Trước khi push:
   ```bash
   npm run lint
   npm run format
   npm run typecheck
   npm test
   ```
4. Mở Pull Request vào `develop`.

## Rules

- Không log password, token, authorization code, client secret, CSRF token.
- Không commit `.env`, private key, JWKS private key.
- PKCE chỉ dùng `S256`; redirect URI phải exact match.
- Migration phải idempotent (`IF NOT EXISTS`) và backward compatible.

Chi tiết: [guide/rules.md](guide/rules.md).
