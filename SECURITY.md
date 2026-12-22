# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅        |

## Reporting a Vulnerability

**Please do not open a public issue for security vulnerabilities.**

Report privately via [GitHub Security Advisories](https://github.com/MingKheng28/sso-vietprodev/security/advisories/new).
Include steps to reproduce, affected endpoints/versions, and impact. You can expect an initial response within 7 days.

## Scope notes

- Files in `secrets/` are **development-only**. Always generate fresh keys with `npm run jwks:generate` for any real deployment.
- Demo credentials (`admin@sso.local`) are for local use only — change them before exposing the server.
