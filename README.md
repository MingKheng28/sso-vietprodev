<div align="center">

# 🔐 SSO VietProDev

**Single Sign-On Authorization Server** — OAuth 2.0 / OpenID Connect Identity Provider, cho phép đăng nhập một lần vào nhiều dự án.

[![CI](https://github.com/MingKheng28/sso-vietprodev/actions/workflows/ci.yml/badge.svg)](https://github.com/MingKheng28/sso-vietprodev/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-audit-47A248?logo=mongodb&logoColor=white)

<img src=".github/assets/login.png" alt="Trang đăng nhập SSO" width="45%">
&nbsp;
<img src=".github/assets/register.png" alt="Trang đăng ký tài khoản SSO" width="45%">

</div>

---

## ✨ Features

- **OIDC chuẩn** dựa trên [`oidc-provider`](https://github.com/panva/node-oidc-provider): Authorization Code + PKCE (`S256`), refresh token rotation, introspection, revocation, RP-initiated logout
- **Multi-project SSO** — đăng nhập một lần, dùng cho nhiều backend (kèm 2 demo project A/B)
- **Security-first**: Argon2id, rate limiting, brute-force protection, PKCE, redirect URI exact match
- **Audit log** append-only trên MongoDB, tự động retry khi ghi lỗi
- **High Availability**: Patroni + etcd + HAProxy + PgBouncer
- **Hạ tầng triển khai**: Docker, Kubernetes / Helm, Prometheus metrics, GitHub Actions CI/CD

## 🏗️ Architecture

```mermaid
flowchart LR
    B[Browser] --> SSO[SSO Server<br/>NestJS + oidc-provider]
    SSO --> PG[(PostgreSQL<br/>users, clients, sessions)]
    SSO --> MG[(MongoDB<br/>audit logs)]
    A[Demo Project A] <-->|OAuth2 / OIDC| SSO
    C[Demo Project B] <-->|OAuth2 / OIDC| SSO
```

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Setup environment
cp .env.example .env      # Windows CMD: copy .env.example .env
# Edit .env — đổi port 6432 thành 5432 trong SSO_LOGIN_PRIMARY_URL khi chạy local

# 3. Start local databases
docker compose -f docker-compose.local.yml up -d

# 4. Run migrations & seeds
npm run migration:run
npm run seed

# 5. Generate OIDC signing keys (bắt buộc, server không chạy nếu thiếu)
npm run jwks:generate

# 6. Start development server
npm run start:dev
# SSO available at http://localhost:3000
```

**Demo credentials:**

```
Email:    admin@sso.local
Password: ChangeMeAdmin123!
```

## 🧰 Công nghệ

| Lớp | Công nghệ |
|------|-----------|
| Framework | NestJS + TypeScript |
| Authorization Server | `oidc-provider` (RFC 8414) |
| SSO Database | PostgreSQL 16 |
| Audit Log | MongoDB |
| HA Infrastructure | Patroni + etcd + HAProxy + PgBouncer |
| Deployment | Docker, Kubernetes / Helm, GitHub Actions |
| Metrics | Prometheus (`/metrics`) |

## 📁 Cấu trúc dự án

```
sso-vietprodev/
├── src/
│   ├── admin/           # Admin API (db-health, clients, users)
│   ├── app.module.ts
│   ├── auth/            # Auth service, session, password
│   ├── audit/           # Audit logger → MongoDB
│   ├── clients/         # OIDC client management
│   ├── config/          # Configuration & validation
│   ├── database/        # PostgreSQL & MongoDB clients
│   ├── db-manager/      # Multi-project DB connection manager
│   ├── health/          # Health check endpoints
│   ├── oidc/            # OIDC provider + interaction views
│   ├── project-integrations/  # User mapping across projects
│   ├── scheduler/       # Cron jobs (backup, health, cleanup)
│   ├── security/        # Rate limiting, brute-force, CSRF
│   └── users/           # Users CRUD
├── demo-projects/       # Demo backend projects (Demo A & B)
├── infrastructure/      # Docker, Helm, K8s, monitoring configs
├── migrations/          # SQL migrations for SSO DB
├── seeds/               # Seed data (admin user, roles, clients)
├── scripts/             # Utility scripts (JWKS, migration, smoke test)
├── config/              # Example configs (db-connections, oidc, clients)
└── guide/               # Vận hành & hướng dẫn chi tiết
```

## 🔌 API Endpoints

### Health & Metrics

| Method | Endpoint | Mục đích |
|--------|----------|-----------|
| GET | `/health/live` | Liveness probe |
| GET | `/health/ready` | Readiness probe |
| GET | `/health/dependencies` | Chi tiết dependency status |
| GET | `/metrics` | Prometheus metrics |

### OIDC Endpoints

| Method | Endpoint | Mục đích |
|--------|----------|-----------|
| GET | `/.well-known/openid-configuration` | OIDC Discovery metadata |
| GET | `/oauth/authorize` | Authorization endpoint |
| POST | `/oauth/token` | Token exchange |
| GET | `/oauth/userinfo` | UserInfo |
| GET | `/oauth/jwks` | JWKS public keys |
| POST | `/oauth/introspect` | Token introspection |
| POST | `/oauth/revoke` | Token revocation |
| GET | `/oauth/logout` | RP-initiated logout |

### Admin API (requires `x-admin-api-key` header)

| Method | Endpoint | Mục đích |
|--------|----------|-----------|
| GET | `/admin/db-health` | Health check all DBs |
| GET | `/admin/clients` | List OIDC clients |
| GET | `/admin/db-connections` | List project DB connections |
| POST | `/admin/db-connections/test` | Test DB connection |
| GET | `/admin/users/:id` | Get user by ID |

## 📚 Tài liệu

| Tài liệu | Nội dung |
|----------|----------|
| [guide/README.md](guide/README.md) | Mục lục guide — đọc theo thứ tự |
| [guide/01-local-setup.md](guide/01-local-setup.md) | Setup local từ đầu |
| [guide/00-setup-and-run-local-full.md](guide/00-setup-and-run-local-full.md) | Hướng dẫn chi tiết từng bước |
| [guide/13-demo-backend-multi-project-sso.md](guide/13-demo-backend-multi-project-sso.md) | Test demo multi-project SSO |
| [guide/rules.md](guide/rules.md) | Coding & security rules |

## 🛠️ Scripts

```bash
npm run start:dev      # Development server
npm run build          # Production build
npm run start:prod     # Run the production build

npm run lint           # ESLint
npm run format         # Prettier format
npm run typecheck      # TypeScript type check

npm run migration:run  # Run SQL migrations
npm run seed           # Seed database
npm run jwks:generate  # Generate OIDC signing keys
npm run db:test        # Test DB connections
npm run smoke:oidc     # Smoke test OIDC discovery

npm test               # Unit tests
npm run test:e2e       # E2E tests (không cần database)
```

## 🧪 Demo Projects

2 backend demo mô phỏng Project A/B thật, dùng để test multi-project SSO flow.

```
demo-projects/
├── demo-project-a-api/   # Port 3001
└── demo-project-b-api/   # Port 3002
```

Mỗi demo project chạy độc lập và kết nối SSO tại `http://localhost:3000`. Xem chi tiết tại [demo-projects/demo-project-a-api/README.md](demo-projects/demo-project-a-api/README.md).

## 🛡️ Bảo mật

- Password hash bằng Argon2id
- PKCE bắt buộc (`S256`) cho public clients
- Redirect URI exact match — không wildcard
- Refresh token rotation
- Token ký bằng key riêng của từng môi trường; server từ chối khởi động nếu thiếu key
- Rate limiting theo IP cho đăng nhập, đăng ký và token endpoint
- Brute-force protection: khoá tạm khi đăng nhập sai nhiều lần
- Audit log (MongoDB) cho mọi auth event
- Không commit `.env`, private key, secret

Phát hiện lỗ hổng? Xem [SECURITY.md](SECURITY.md).

## 🗺️ Roadmap

Cần hoàn thành trước khi dùng cho production:

- [ ] Dùng chung bộ đếm rate limit giữa các replica (hiện mỗi replica đếm riêng trong bộ nhớ)
- [ ] Tách read/write cho PostgreSQL

## 🤝 Contributing

Xem [CONTRIBUTING.md](CONTRIBUTING.md).

## 📄 License

[MIT](LICENSE) © 2026 Minh Khang
