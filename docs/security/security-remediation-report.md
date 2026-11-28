# Bloom Backend Security Remediation Report

- **Project:** Bloom (`MS-Official/Bloom`)
- **Issue:** GitHub Issue #1 — Backend Security and Stabilization
- **Working Branch:** `fix/1-backend-security`
- **Target Branch:** `development`
- **Baseline Audit:** [backend-security-audit.md](./backend-security-audit.md)

---

## 1. Before-and-After Security Comparison

### 1.1 Dependency Vulnerability Summary (`npm audit`)

| Scope | Metric | Before | After | Delta |
| --- | --- | ---: | ---: | ---: |
| **Production (`npm audit --omit=dev`)** | **Total** | **8** | **0** | **-8 (100% resolved)** |
| | Critical | 2 | 0 | -2 |
| | High | 2 | 0 | -2 |
| | Moderate | 4 | 0 | -4 |
| | Low | 0 | 0 | 0 |
| **Full Workspace (`npm audit`)** | **Total** | **66** | **56** | **-10** |
| | Critical | 4 | 2 | -2 |
| | High | 6 | 2 | -4 |
| | Moderate | 55 | 51 | -4 |
| | Low | 1 | 1 | 0 |

> All **56 remaining workspace vulnerabilities** reside exclusively in `devDependencies` (`generator-jhipster`, `generator-jhipster-nodejs`, `jest`, `rimraf`, `eslint`, `nodemon`) and are excluded from production builds (`npm ci --omit=dev`). `npm audit fix --force` was **not** run, as it proposes destructive downgrades (e.g., `generator-jhipster@7.9.4`, `nodemon@3.1.11`).

### 1.2 Security & Stabilization Controls

| Control Area | Before | After |
| --- | --- | --- |
| Unused microservice deps (`eureka-js-client`, `cloud-config-client`) | Installed in `server/package.json`; dead code in `main.ts` pulling deprecated `request` (6 prod CVEs) | Removed from `package.json`, `package-lock.json`, and `main.ts` |
| `multer` DoS (`GHSA-q7qp-rjg7-q26m`) | `@nestjs/platform-express@12.1.2` (`multer@2.4.0`, High) | Upgraded NestJS 12 core packages to `12.6.3` (patched `multer`) |
| `node-forge` advisories (devDependency) | `sonarqube-scanner@5.0.1` (`node-forge <=1.4.2`, High) | Upgraded to `sonarqube-scanner@5.1.0` |
| JWT secret management | Hardcoded Base64 secret in `application.yml` | Removed from `application.yml`; loaded from env (`JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET` or `JWT_SECRET`) with fail-fast validation (`getJwtSecret()`); test-only secret isolated to `application-test.yml` |
| Registry credentials | Hardcoded `admin:admin` in `config.ts`, `application*.yml`, and `main.ts` | Removed from all config files and `main.ts` |
| Admin user creation password storage | `UserController.createUser` / `updateUser` stored plaintext `login` as password (`updatePassword = false`) | Hashes password on creation (`updatePassword = true` / `!updated`) |
| Seeded default accounts | Always seeded weak passwords (`admin/admin`, `system/system`) in all environments | Configurable via `SEED_*_PASSWORD` env vars; default weak-password seeding skipped in `prod` unless explicitly configured |
| TypeORM `TransactionNotStartedError` | `CreateTables` manually called `queryRunner.commitTransaction()` inside `MigrationExecutor`'s active transaction | Configured `migrationsTransactionMode: 'each'` and `transaction = false` on `CreateTables`; removed manual `commitTransaction()` |
| TypeORM CLI & env config | `ormconfig.ts` exported plain options; CLI passed `-f` instead of `-d`; hardcoded DB creds; broken SQLite fallback path | `ormconfig.ts` loads `.env` and exports `DataSource`; CLI uses `-d ormconfig.ts`; `orm.config.ts` reads `DB_*` env vars and uses `path.join()` for SQLite fallback |
| CORS & HTTP headers | `cors: true` (all origins allowed); `X-Powered-By` exposed; Swagger always on in `prod` | Env-driven `CORS_ALLOWED_ORIGINS` (safe localhost defaults in `dev`, disabled in `prod` unless configured); `X-Powered-By` disabled; Swagger disabled by default in `prod` (`SWAGGER_ENABLED`) |
| Docker PostgreSQL | `POSTGRES_HOST_AUTH_METHOD=trust`; volume commented out; `docker:db:down` used `-v` | Password auth (`POSTGRES_PASSWORD`); named persistent volume `bloom_postgres_data:/var/lib/postgresql`; removed `-v` from `docker:db:down` |
| Git tracking & `.gitignore` | `backend/server/.env` tracked in Git; `.env` not ignored | Untracked `backend/server/.env` (`git rm --cached`); hardened root and `backend/.gitignore`; added `backend/server/.env.example` |

---

## 2. Implementation Changes

- **Git & Environment:**
  - `.gitignore` & `backend/.gitignore`: Added ignore rules for `.env`, `.env.*` (except `!.env.example`), key/certificate files (`*.pem`, `*.key`, `*.p12`), SQLite files, `dist/`, and `coverage/`.
  - Untracked `backend/server/.env` from Git while preserving local developer config.
  - Added `backend/server/.env.example`.
- **Dependencies (`backend/server/package.json`, `backend/package-lock.json`):**
  - Removed `eureka-js-client` and `cloud-config-client`.
  - Upgraded `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, and `@nestjs/testing` from `12.1.2` to `12.6.3`.
  - Upgraded `sonarqube-scanner` from `5.0.1` to `5.1.0`.
  - Fixed `typeorm`, `typeorm:migration:generate`, `typeorm:migration:run`, and `typeorm:schema:sync` scripts to pass `-d ormconfig.ts`.
- **Application Configuration & Bootstrap:**
  - `backend/server/src/config.ts`: Added early `dotenv.config()`, default `BACKEND_ENV = 'dev'`, `JWT_SECRET` fallback alias, `getJwtSecret()` startup validation, and removed hardcoded registry password defaults.
  - `backend/server/src/config/application.yml`, `application-dev.yml`, `application-prod.yml`, `application-test.yml`: Removed hardcoded JWT secret and Eureka/Cloud Config blocks; isolated test-only JWT secret in `application-test.yml`.
  - `backend/server/src/main.ts`: Removed `loadCloudConfig()` and `registerAsEurekaService()`, added fail-fast `getJwtSecret()`, env-driven CORS (`CORS_ALLOWED_ORIGINS`), `x-powered-by` removal, and `SWAGGER_ENABLED` environment guard.
  - `backend/server/src/module/auth.module.ts` & `backend/server/src/security/passport.jwt.strategy.ts`: Switched to `getJwtSecret()`.
  - `backend/server/src/web/rest/user.controller.ts`: Enabled password hashing when creating users via admin endpoints.
- **Database & Migrations:**
  - `backend/server/src/orm.config.ts`: Added `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` env support, `migrationsTransactionMode: 'each'`, and `path.join()` for the SQLite fallback path.
  - `backend/server/ormconfig.ts`: Loaded `.env` and exported a TypeORM `DataSource` instance.
  - `backend/server/src/migrations/1570200270081-CreateTables.ts`: Set `transaction = false as const` and removed manual `queryRunner.commitTransaction()`.
  - `backend/server/src/migrations/1570200490072-SeedUsersRoles.ts`: Added `SEED_*_PASSWORD` env overrides and production guard against default weak credentials.
- **Docker:**
  - `backend/docker/postgresql.yml`: Enabled password authentication and named persistent volume `bloom_postgres_data:/var/lib/postgresql`.
  - `backend/docker/app.yml`: Wired `DB_*`, `JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET`, `CORS_ALLOWED_ORIGINS`, and `SWAGGER_ENABLED` environment variables.
  - `backend/package.json`: Removed `-v` from `docker:db:down` to prevent accidental data loss.

---

## 3. Verification & Test Results

| Verification Check | Command / Endpoint | Result |
| --- | --- | --- |
| Production vulnerability audit | `npm audit --omit=dev` | **PASSED** — `0 vulnerabilities` |
| Backend TypeScript compilation | `npm run build:app` | **PASSED** |
| ESLint static analysis | `npm run lint -w server` | **PASSED** — 0 errors (4 pre-existing unused-directive warnings) |
| Unit tests | `npm run test:server` | **PASSED** — 3/3 suites, 8/8 tests |
| End-to-end tests | `npm run test:server:e2e` | **PASSED** — 3/3 suites, 19/19 tests |
| Fresh PostgreSQL migrations | `DB_NAME=bloomApp_migration_test npm run typeorm:migration:run` | **PASSED** — `CreateTables1570200270081` & `SeedUsersRoles1570200490072` succeeded with zero `TransactionNotStartedError` |
| Existing PostgreSQL DB preservation | `npm run typeorm:migration:run` against `bloomApp` | **PASSED** — `No migrations are pending`; existing data untouched |
| Live JWT authentication | `POST /api/authenticate` + `GET /api/account` | **PASSED** — HTTP 200, valid JWT returned, user profile returned without password |
| Swagger UI & OpenAPI JSON | `GET /api/v2/api-docs` & `/api/v2/api-docs-json` | **PASSED** — HTTP 200, valid OpenAPI 3.0.0 schema |
| CORS & HTTP header hardening | `Origin: http://localhost:3000` vs `https://evil.example.com` | **PASSED** — Allowed origin gets ACAO header; disallowed origin receives no ACAO header; `X-Powered-By` absent |

---

## 4. Unresolved Risks & Recommended Next Steps

1. **DevDependency Advisories (56 remaining in `devDependencies`):**
   - `generator-jhipster` and `generator-jhipster-nodejs` are scaffolding tools that pull `simple-git` (Critical) and `fast-xml-parser` (Low). Once JHipster code generation is no longer needed, consider removing `generator-jhipster` and `generator-jhipster-nodejs` from `backend/package.json` `devDependencies` to eliminate these dev-only advisories.
   - Monitor upstream releases of `jest`, `rimraf`, `eslint`, and `nodemon` for patches to `glob` and `minimatch`.
2. **Existing Local Docker PostgreSQL Container (`bloomapp-postgresql-1`):**
   - The currently running container was initialized before this fix using `POSTGRES_HOST_AUTH_METHOD=trust` and an anonymous Docker volume. To preserve existing data, it was not destroyed during this task. Developers should migrate to the updated `postgresql.yml` (password auth + named volume `bloom_postgres_data`) using `pg_dump`/`pg_restore` when ready (see [backend-development-setup.md](../setup/backend-development-setup.md)).
3. **Git History Secret Rotation:**
   - Because `application.yml` previously contained a hardcoded JWT secret in earlier commits, treat that historical secret as permanently compromised and never reuse it in any environment.
4. **Future Hardening (Post-Issue #1):**
   - Add `helmet` middleware and `@nestjs/throttler` rate limiting on `/api/authenticate` and `/api/register`.
   - Implement proper email-verified account activation and password reset flows (currently stubbed as HTTP 500 in `AccountController`).
   - Add automated CI workflow running `npm audit --omit=dev`, `npm run build:app`, `npm run test:server`, and `npm run test:server:e2e`.
