# Bloom Backend Development Setup Guide

- **Project:** Bloom (`MS-Official/Bloom`)
- **Backend Stack:** NestJS 12, TypeORM 1.1, PostgreSQL 18, `better-sqlite3` (tests)
- **Associated Issue:** GitHub Issue #1 — Backend Security and Stabilization

---

## 1. Prerequisites

- **Node.js:** `>= 24.21.0` (verified on `v24.22.0`)
- **npm:** `>= 11.x` (verified on `11.19.1`)
- **Docker & Docker Compose:** Required for local PostgreSQL (`postgres:18.6`)
- **OpenSSL:** Used to generate a local Base64 JWT secret

---

## 2. Initial Setup

### 2.1 Install Dependencies

```bash
cd backend
npm install
```

### 2.2 Configure Environment Variables

Copy the tracked template to a local, untracked `.env` file:

```bash
cp backend/server/.env.example backend/server/.env
```

Generate a 512-bit Base64 JWT signing secret and set `JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET` in `backend/server/.env`:

```bash
openssl rand -base64 64 | tr -d '\n'
```

Key environment variables in `backend/server/.env`:

| Variable | Required | Default (`dev`) | Description |
| --- | --- | --- | --- |
| `BACKEND_ENV` | Yes | `dev` | Active profile: `dev`, `test`, or `prod` |
| `NODE_SERVER_PORT` | No | `8080` | HTTP listen port |
| `DB_HOST` | No | `127.0.0.1` (`postgresql` in `prod`) | PostgreSQL host |
| `DB_PORT` | No | `5432` | PostgreSQL port |
| `DB_NAME` | No | `bloomApp` | PostgreSQL database name |
| `DB_USERNAME` | No | `bloomApp` | PostgreSQL username |
| `DB_PASSWORD` | Recommended | `''` (set to `bloom_dev_password` in Docker) | PostgreSQL password |
| `JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET` | **Yes** | *(none)* | Base64 JWT signing secret (min 32 chars). Alias: `JWT_SECRET` |
| `CORS_ALLOWED_ORIGINS` | In `prod` | Localhost ports in `dev`; disabled in `prod` | Comma-separated list of allowed CORS origins |
| `SWAGGER_ENABLED` | No | `true` in `dev`/`test`; `false` in `prod` | Enables Swagger UI at `/api/v2/api-docs` |

> **Security Note:** `backend/server/.env` is ignored by Git. Never commit `.env` files or real secrets.

---

## 3. Running PostgreSQL with Docker

Start the local PostgreSQL container (bound to `127.0.0.1:5432` with persistent named volume `bloom_postgres_data`):

```bash
cd backend
npm run docker:db:up
```

Stop PostgreSQL **without** deleting database data:

```bash
cd backend
npm run docker:db:down
```

### Migrating an Older `trust`-Mode Container Safely (Without Losing Data)

If you have an existing `bloomapp-postgresql-1` container created before Issue #1 (using an anonymous volume and `POSTGRES_HOST_AUTH_METHOD=trust`):

1. Back up the existing database:
   ```bash
   docker exec bloomapp-postgresql-1 pg_dump -U bloomApp -d bloomApp > bloomApp_backup.sql
   ```
2. Recreate the container with the updated `backend/docker/postgresql.yml`:
   ```bash
   cd backend
   docker compose -f docker/postgresql.yml down
   DB_PASSWORD=bloom_dev_password npm run docker:db:up
   ```
3. Restore your backup:
   ```bash
   docker exec -i bloomapp-postgresql-1 psql -U bloomApp -d bloomApp < bloomApp_backup.sql
   ```

---

## 4. Database Migrations

Migrations run automatically on application startup (`migrationsRun: true`) and can also be executed manually via TypeORM CLI:

```bash
cd backend/server
npm run typeorm:migration:run
```

Driver matrix across environments:

| `BACKEND_ENV` | Driver | Database | `synchronize` | `migrationsRun` | `migrationsTransactionMode` |
| --- | --- | --- | --- | --- | --- |
| `dev` | `pg` (PostgreSQL) | `DB_NAME` (`bloomApp`) | `false` | `true` | `each` |
| `prod` | `pg` (PostgreSQL) | `DB_NAME` (`bloomApp`) | `false` | `true` | `each` |
| `test` | `better-sqlite3` | `:memory:` | `true` | `true` | `each` |

---

## 5. Building, Running & Testing

Run from `backend/`:

```bash
# Build TypeScript and copy YAML config resources to server/dist/
npm run build:app

# Start development server (watch mode)
npm run start:server

# Run ESLint + Jest unit tests (uses in-memory better-sqlite3)
npm run test:server

# Run Jest end-to-end tests (uses in-memory better-sqlite3)
npm run test:server:e2e
```

Once running in `dev` mode:
- **Health / Info:** `http://127.0.0.1:8080/management/info`
- **Swagger UI:** `http://127.0.0.1:8080/api/v2/api-docs`
- **Authenticate:** `POST http://127.0.0.1:8080/api/authenticate`

---

## 6. Production Deployment Checklist

- Set `BACKEND_ENV=prod`.
- Provide a strong, unique `JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET` (`openssl rand -base64 64`).
- Set strong `DB_PASSWORD`, `DB_HOST`, `DB_USERNAME`, and `DB_NAME`.
- Explicitly configure `CORS_ALLOWED_ORIGINS` to your production frontend origin(s).
- Keep `SWAGGER_ENABLED=false` (default in `prod`).
- Export a unique, strong `SEED_ADMIN_PASSWORD` before the initial migration, or provision an administrator separately. Docker Compose forwards the exported seed variables. In production the migration only creates a seed account when its own non-default password is configured. Changing a seed variable after the migration runs does not create or reset an account.
