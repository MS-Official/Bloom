# Bloom Backend Security & Stabilization Audit

- **Project:** Bloom (`MS-Official/Bloom`)
- **Issue:** GitHub Issue #1 — Backend Security and Stabilization
- **Branch:** `fix/1-backend-security` (target: `development`)
- **Audit Scope:** Existing generated NestJS backend (`backend/` and `backend/server/`)
- **Runtime Baseline:** Node.js `v24.22.0`, npm `11.19.1`, PostgreSQL `18.6` (Docker)

---

## 1. Executive Summary

The Bloom backend was scaffolded using **JHipster `9.4.0`** with the **`generator-jhipster-nodejs` `4.2.0`** blueprint as a **monolithic** NestJS `12.1.2` + TypeORM `1.1.1` application using JWT authentication and PostgreSQL (production/development) with `better-sqlite3` (in-memory tests).

The pre-remediation audit identified **critical and high-severity security vulnerabilities**, **broken TypeORM migration execution**, **hardcoded secrets/credentials**, **untracked/unsafe environment management**, **permissive CORS**, **non-persistent/unauthenticated Docker PostgreSQL defaults**, and **tracked sensitive files in Git**.

| Audit Area | Baseline Status | Severity |
| --- | --- | --- |
| Production Dependencies (`npm audit --omit=dev`) | 8 vulnerabilities (2 Critical, 2 High, 4 Moderate) | Critical |
| Full Workspace Dependencies (`npm audit`) | 66 vulnerabilities (4 Critical, 6 High, 55 Moderate, 1 Low) | High |
| Hardcoded JWT Secret & Registry Credentials | Hardcoded Base64 JWT secret in `application.yml`; hardcoded `admin:admin` registry URLs | Critical |
| Default Seeded Credentials & Plaintext Admin User Creation | Seeded `admin`/`system` accounts with weak default passwords; `UserController.createUser` sets `password = login` without hashing (`updatePassword = false`) | High |
| TypeORM Migrations & CLI | `CreateTables` prematurely calls `queryRunner.commitTransaction()` causing `TransactionNotStartedError`; TypeORM CLI scripts use legacy `-f` instead of `-d` and export plain options instead of `DataSource` | High |
| TypeORM Environment Configuration | Hardcoded DB host/user/empty password; broken SQLite fallback path (`${__dirname}../../target/...`) | High |
| CORS & HTTP Hardening | `cors: true` allows all origins; Swagger unconditionally exposed in `prod`; `X-Powered-By` enabled | High |
| Docker PostgreSQL Configuration | `POSTGRES_HOST_AUTH_METHOD=trust` (no password); persistent volume commented out (anonymous volume only) | High |
| Git Tracking & `.gitignore` | `backend/server/.env` tracked in Git; root `.gitignore` only ignores `.DS_Store`; `.env` files not ignored | High |

---

## 2. Backend Architecture Overview

- **Generator Metadata (`backend/.yo-rc.json`):** `applicationType: "monolith"`, `authenticationType: "jwt"`, `databaseType: "sql"`, `prodDatabaseType: "postgresql"`, `skipClient: true`.
- **Workspace Structure:**
  - `backend/package.json`: npm workspace root (`workspaces: ["server"]`) containing JHipster generator devDependencies, linting/formatting tools, and Docker helper scripts.
  - `backend/server/`: NestJS application (`src/`, `test/`, `e2e/`, `scripts/`).
- **Modules & Endpoints:**
  - `AuthModule` (`UserJWTController`, `PublicUserController`, `AccountController`)
  - `UserModule` (`UserController`, `ManagementController`)
  - Swagger UI mounted at `/api/v2/api-docs`.
- **Database Layer:**
  - Entities: `User` (`jhi_user`), `Authority` (`jhi_authority`), join table `jhi_user_authorities_jhi_authority`.
  - Migrations: `1570200270081-CreateTables.ts`, `1570200490072-SeedUsersRoles.ts`.

---

## 3. Dependency & `npm audit` Root Cause Analysis

### 3.1 Baseline Audit Totals

| Scope | Total | Critical | High | Moderate | Low |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full workspace (`npm audit`) | 66 | 4 | 6 | 55 | 1 |
| Production only (`npm audit --omit=dev`) | 8 | 2 | 2 | 4 | 0 |

### 3.2 Production Dependency Vulnerabilities (Root Causes)

All **8 production vulnerabilities** originate from **two dependency chains**:

1. **`eureka-js-client@4.5.0` → deprecated `request` (6 of 8 production vulnerabilities):**
   - `form-data <=2.5.5` (**Critical**): `GHSA-fjxv-7rqg-78g4` (unsafe random boundary), `GHSA-hmw2-7cc7-3qxx` (CRLF injection).
   - `request *` (**Critical** via transitive `form-data` + **Moderate** `GHSA-p8p7-x288-28g6` SSRF).
   - `qs <=6.15.4` (**Moderate**): `GHSA-6rw7-vpxm-498p`, `GHSA-4mjr-xmp4-gh2g` (DoS).
   - `tough-cookie <4.1.3` (**Moderate**): `GHSA-72xf-g2v4-qvf3` (Prototype Pollution).
   - `uuid <11.1.1` (**Moderate**): `GHSA-w5hq-g745-h8pq` (missing buffer bounds check).
   - **Fix status:** No upstream fix available (`request` is deprecated).

2. **`@nestjs/platform-express@12.1.2` → `multer@2.4.0` (2 of 8 production vulnerabilities):**
   - `multer 2.0.0 - 2.4.0` (**High**): `GHSA-q7qp-rjg7-q26m` (DoS via pending asynchronous `fileFilter` after request teardown).
   - **Fix status:** Fixed in `@nestjs/platform-express@12.6.3` (non-breaking minor upgrade within NestJS 12).

### 3.3 DevDependency Vulnerabilities (Root Causes)

The remaining **58 vulnerabilities** exist exclusively in `devDependencies` (not shipped in the production Docker image):

1. **`sonarqube-scanner@5.0.1` → `node-forge <=1.4.2` (High, 21 advisories):** Fixed in `sonarqube-scanner@5.1.0` (non-breaking minor upgrade).
2. **`generator-jhipster@9.4.0` / `generator-jhipster-nodejs@4.2.0` → `simple-git <=4.0.1` & `@simple-git/argv-parser <2.0.1` (Critical), `fast-xml-parser <=5.11.2` (Low), `minimatch` (Moderate), `glob` (Moderate):** Scaffolding-only devDependencies. Running `npm audit fix --force` would destructively downgrade `generator-jhipster` to `7.9.4`.
3. **`jest@30.5.2`, `rimraf@5.0.10`, `eslint@10.12.0`, `nodemon@3.1.14` → `glob` & `minimatch` (Moderate):** Test/dev toolchain transitive advisories; `npm audit fix --force` proposes breaking downgrades/major changes.

---

## 4. Investigation of Eureka, `cloud-config-client`, and Multer

| Package | Direct / Transitive | Used in Codebase? | Required for Bloom? | Decision |
| --- | --- | --- | --- | --- |
| `eureka-js-client` (`4.5.0`) | Direct (`server/package.json`) | Only in `main.ts` (`registerAsEurekaService()`), disabled by `eureka.client.enabled: false` in `application.yml` | **No.** Bloom is a monolith, not a Eureka microservice mesh. | **Remove** package and dead registration code from `main.ts`. |
| `cloud-config-client` (`1.6.2`) | Direct (`server/package.json`) | Only in `main.ts` (`loadCloudConfig()`), disabled by `eureka.client.enabled: false` (and not even `await`ed) | **No.** Bloom uses local YAML + `.env` / environment variables, not Spring Cloud Config Server. | **Remove** package and dead config-client code from `main.ts`. |
| `multer` (`2.4.0`) | Transitive via `@nestjs/platform-express@12.1.2` | Indirectly required by `@nestjs/platform-express` HTTP adapter | **Yes** (as part of `@nestjs/platform-express`). | **Upgrade** `@nestjs/platform-express` (and matching NestJS 12 core packages) to `12.6.3` to pull patched `multer`. |

---

## 5. TypeORM Driver Configuration & `TransactionNotStartedError` Investigation

### 5.1 Driver Configurations (`backend/server/src/orm.config.ts`)

- **`prod`:** `postgres` (`pg`), hardcoded `host: 'postgresql'`, `port: 5432`, `database: 'bloomApp'`, `username: 'bloomApp'`, `password: ''`. No environment variable support.
- **`dev`:** `postgres` (`pg`), hardcoded `host: '127.0.0.1'`, `port: 5432`, `database: 'bloomApp'`, `username: 'bloomApp'`, `password: ''`. No environment variable support.
- **`test`:** `better-sqlite3`, `database: ':memory:'`, `synchronize: true`, `migrationsRun: true`.
- **Fallback (`else`):** `better-sqlite3`, `database: `${__dirname}../../target/db/sqlite-dev-db.sql`` — **bug**: missing path separator between `__dirname` and `../../`.

### 5.2 Root Cause of `TransactionNotStartedError`

In `backend/server/src/migrations/1570200270081-CreateTables.ts`:

```ts
public async up(queryRunner: QueryRunner): Promise<any> {
  if (process.env.BACKEND_ENV === 'prod' || process.env.BACKEND_ENV === 'dev') {
    if (queryRunner.isTransactionActive) {
      await queryRunner.commitTransaction();
    }
  }
  await queryRunner.dataSource.synchronize();
}
```

In **TypeORM `1.1.1`** (`MigrationExecutor.executePendingMigrations()`):
1. By default (`migrationsTransactionMode: 'all'`), `MigrationExecutor` starts a single transaction on `queryRunner` (`transactionStartedByUs = true`) before executing pending migrations.
2. In `dev` and `prod`, `CreateTables1570200270081.up()` manually calls `await queryRunner.commitTransaction()`, terminating `MigrationExecutor`'s active transaction mid-flight.
3. After running the remaining migrations, `MigrationExecutor` attempts to commit the transaction it started (`await queryRunner.commitTransaction()`), which calls `PostgresQueryRunner.commitTransaction()`.
4. Because `isTransactionActive` is now `false`, TypeORM throws **`TransactionNotStartedError: Transaction is not started yet`**.
5. This did not manifest in `test` mode only because the `if` condition excluded `BACKEND_ENV === 'test'`.

### 5.3 Broken TypeORM CLI Scripts

Running `npm run typeorm:migration:run` in `backend/server` fails with:
```
Missing required argument: dataSource
```
- `backend/server/package.json` invokes `typeorm -f ormconfig.ts` (`-f` is `--fake` in TypeORM 1.x; `-d` is required for `--dataSource`).
- `backend/server/ormconfig.ts` exports `ormConfig()` (plain options) instead of a `DataSource` instance and does not load `.env`.

---

## 6. Authentication, Secrets, CORS & Environment Management

1. **Hardcoded JWT Secret (`backend/server/src/config/application.yml:45`):** A static 128-byte Base64 secret is committed directly in source control and copied into `dist/config/`. Anyone with repository access can forge valid `ROLE_ADMIN` tokens.
2. **Hardcoded Registry Credentials (`config.ts`, `application.yml`, `main.ts`):** Default `jhipster.registry.password: admin` and `http://admin:admin@localhost:8761/...` embedded in config and source code.
3. **Weak Seeded Accounts (`1570200490072-SeedUsersRoles.ts`):** Seeds `system/system`, `admin/admin`, `user/user`, and `anonymoususer/anonymoususer`. Must not be left unchanged in production; seed passwords should support environment overrides.
4. **Un-hashed Password on Admin User Creation (`user.controller.ts:65,86`):** `createUser()` and `updateUser()` (create path) assign `userDTO.password = userDTO.login` and call `userService.save(userDTO, req.user?.login)` with default `updatePassword = false`, storing plaintext passwords in `jhi_user`.
5. **Unrestricted CORS (`main.ts:17`):** `const appOptions = { cors: true };` allows arbitrary origins (`*`).
6. **Swagger Always Enabled (`main.ts:30`):** OpenAPI UI is exposed unconditionally in `prod`.
7. **Environment Variable Loading (`main.ts:1`, `config.ts:100`):** `dotenv` is only loaded in `main.ts`, not in `config.ts` or `ormconfig.ts`. If `BACKEND_ENV` is unset, `config.ts` crashes trying to read `application-undefined.yml`. No `.env.example` exists.
8. **HTTP Fingerprinting:** Express `X-Powered-By` header is not disabled.

---

## 7. Docker PostgreSQL Configuration & Persistence

Inspecting `backend/docker/postgresql.yml` and the running container `bloomapp-postgresql-1`:
- **Authentication:** `POSTGRES_HOST_AUTH_METHOD=trust` allows passwordless superuser access as `bloomApp`.
- **Persistence:** The `volumes:` section in `backend/docker/postgresql.yml` is commented out. The running container currently stores data in an anonymous Docker volume (`af69a309...` mounted at `/var/lib/postgresql`). Running `npm run docker:db:down` (`docker compose down -v`) would permanently destroy database data.
- **Database State:** Database `bloomApp` exists and contains `jhi_authority`, `jhi_user` (4 seeded users), `jhi_user_authorities_jhi_authority`, and `migrations` (2 rows). Existing data must be preserved.

---

## 8. Git Tracking & `.gitignore` Audit

- **`backend/server/.env` is tracked in Git** (`git ls-files` includes `backend/server/.env`).
- Root `.gitignore` contains only `.DS_Store`.
- `backend/.gitignore` does not ignore `.env`, `.env.*`, `*.sqlite`, `*.sqlite3`, `*.pem`, `*.key`, or `server/coverage/`.
- `backend/package.json` has `"typescript-eslint": ""` (empty version specifier).

---

## 9. Baseline Build & Test Results

- `npm run build:app`: **Passed**
- `npm run test:server` (lint + unit tests): **Passed** (3 suites, 8 tests; 5 ESLint warnings for unused `eslint-disable` directives)
- `npm run test:server:e2e`: **Passed** (3 suites, 19 tests)
- `npm run typeorm:migration:run`: **Failed** (`Missing required argument: dataSource`)
