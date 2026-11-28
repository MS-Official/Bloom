# Bloom — Stage 0 Validation Report

- **Date:** 28 November 2026
- **Environment:** Node `v24.22.0`, npm `11.19.1`, PostgreSQL `18.6`, SQLite (`better-sqlite3` in-memory for Jest)

## 1. Automated CI Runs (GitHub Actions)

| PR | Commit SHA | Run ID | Backend Validation | PostgreSQL Migration Validation | Production Audit |
| :---: | --- | :---: | :---: | :---: | :---: |
| #10 | `000609a` | `46127969391` | **PASS** | *(added in PR #12)* | **PASS** (0 vulns) |
| #11 | `4357edd` | `46130300893` | **PASS** | *(added in PR #12)* | **PASS** (0 vulns) |
| #12 | `457d971` | `46131771644` | **PASS** | **PASS** (Postgres 18.6, double run idempotent) | **PASS** (0 vulns) |

## 2. Local Verification Summary (`309c01e`)

- **Compilation:** `npm run build:app` — Passed.
- **Static Analysis:** `npm run lint -w server` — 0 errors (4 pre-existing unused-directive warnings in legacy JHipster files).
- **Unit Tests (`npm test -w server -- --runInBand`):** **7/7 suites, 19/19 tests passed:**
  - `test/client/header-util.spec.ts`
  - `test/common/pagination.dto.spec.ts`
  - `test/common/ownership.util.spec.ts`
  - `test/migrations/seed-users-roles.spec.ts`
  - `test/admin/management.controller.spec.ts`
  - `test/config.spec.ts`
  - `src/domain/base/pagination.entity.spec.ts`
- **HTTP E2E Tests (`npm run test:e2e -w server -- --runInBand`):** **4/4 suites, 25/25 tests passed:**
  - `e2e/stage0-security.e2e-spec.ts` (unmocked `AuthGuard` & `RolesGuard`, ADR-005 projection, ADR-003 validation errors, unknown property rejection, sanitized 500 responses)
  - `e2e/app.e2e-spec.ts`, `e2e/account.e2e-spec.ts`, `e2e/user.e2e-spec.ts`
- **OpenAPI Export:** `npm run openapi:export -w server` — exported valid OpenAPI 3.0.0 schema to `docs/api/openapi.json` (757 lines; HTTP 500 account stubs excluded).
- **Security Audit:** `npm audit --omit=dev --audit-level=high` — **`found 0 vulnerabilities`**.
