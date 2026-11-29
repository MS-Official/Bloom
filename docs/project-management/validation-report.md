# Bloom — Validation Report (PR #14 Post-Review Corrections)

- **Date:** 28 November 2026
- **Branch:** `feature/jdl-domain-foundation`
- **Environment:** Node `v24.22.0`, npm `11.19.1`, PostgreSQL `18.6`, SQLite (`better-sqlite3`), NHipster `4.2.0`, CRUDForge `1.0.3`

| Gate | Command / Check | Result |
| --- | --- | --- |
| Clean install & build | `cd backend && npm ci && npm run build:app` | **PASS** |
| ESLint | `npm run lint -w server` | **PASS** (0 errors, 4 pre-existing legacy warnings) |
| Unit tests | `npm test -w server -- --runInBand` | **PASS** (7/7 suites, 19/19 tests) |
| HTTP E2E tests (SQLite) | `npm run test:e2e -w server -- --runInBand` | **PASS** (5/5 suites, 31/31 tests — includes PATCH null/blank 400s, nullable clearing, `id,ASC`/`id,DESC` paging, versioned archive/delete) |
| Real PostgreSQL 18.6 concurrency & unique-index E2E | `npm run test:e2e:postgres -w server` | **PASS** (3/3 tests — concurrent PATCH 200/409, concurrent archive vs PATCH 200/409, concurrent duplicate create & rename 201/200 vs 409) |
| PostgreSQL 18.6 migration + rollback + reapply | `migration:run` → `migration:revert` → `migration:run` | **PASS** (table, FK, and 3 indexes verified on create, removal, and restore) |
| Pinned NHipster 4.2.0 JDL parser | `node backend/jdl/scripts/validate-jdl.mjs backend/jdl/Bloom.jdl` | **PASS** (24 entities, 32 enums, 40 relationships parsed cleanly) |
| JDL automation & CRUDForge adapter tests | `node --test backend/jdl/scripts/jdl-utils.test.mjs` | **PASS** (7/7 tests) |
| OpenAPI 3.0 export & drift check | `npm run openapi:export -w server && git diff --exit-code docs/api/openapi.json` | **PASS** (deterministic byte-for-byte match) |
| Production security audit | `npm audit --omit=dev --audit-level=high` | **PASS** (`0 vulnerabilities`) |
| HTTP E2E + actual CRUDForge 1.0.3 client contract | `npm run test:e2e -w server -- --runInBand` | **PASS** (`6/6` suites, `34/34` tests including `crudforge-client.e2e-spec.ts`) |
| PostgreSQL 18.6 concurrency, response isolation & version boundary/overflow | `npm run test:e2e:postgres -w server` | **PASS** (`1/1` suite, `8/8` tests: `UPDATE ... RETURNING` isolation, update-vs-delete, mandatory bounded version `[1, 2147483647]`, max-version `2147483647` overflow guard, duplicate-name 409) |
| Unit tests (incl. `version.util.spec.ts`) | `npm test -w server -- --runInBand` | **PASS** (`8/8` suites, `22/22` tests) |
| **Wave 1 Post-Merge `development` CI** | `cf9a7059393b7f7363933ecf0af93177597a9727` (Run `46235281915`, PR #14 merged after Codex verification of `9760605`) | **PASS** (`Backend validation`, `PostgreSQL migration validation`, `Production dependency audit`) |
| **Wave 2 (`UserProfile`) Unit, HTTP E2E & CRUDForge Singleton** | `npm test`, `npm run test:e2e` (incl. `user-profile.e2e-spec.ts`, `crudforge-profile-client.e2e-spec.ts`) | **PASS** (Unit: `9/9` suites, `27/27` tests; HTTP E2E + CRUDForge: `8/8` suites, `40/40` tests) |
| **Wave 2 PostgreSQL 18.6 Concurrency, Cross-Entity Cleanup & Rollback** | `migration:run` → `revert` × 2 → `run` + `npm run test:e2e:postgres -w server` | **PASS** (`2/2` suites, `13/13` tests: `user-profile` 5/5 + `life-area` 8/8; `0` prod vulnerabilities) |
| JDL extraction & mandatory pinned NHipster 4.2.0 parser | `node --test jdl/scripts/jdl-utils.test.mjs && node jdl/scripts/validate-jdl.mjs jdl/Bloom.jdl` | **PASS** (`8/8` tests incl. negative parser checks; `24/24` entities parsed) |
