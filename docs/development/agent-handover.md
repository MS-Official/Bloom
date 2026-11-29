# Bloom — Agent Handover Document

- **Repository:** `MS-Official/Bloom`
- **Active Branch (Stage 1 PoC):** `feature/jdl-domain-foundation` (branched from `development` @ `8696b81`)
- **Integration Branch (`development`):** `8696b81` (PRs #10, #11, #12, #13 all merged)
- **Production Branch (`main`):** `06c70a4` (protected; untouched)
- **Handover Date:** 28 November 2026

---

## 1. Stage 1 PoC Completed Work (`feature/jdl-domain-foundation`)

- Tracked single-source-of-truth master JDL at `backend/jdl/Bloom.jdl` (24 business entities, 32 enums; updated deprecated `paginate` → `pagination`).
- Executed isolated `LifeArea` generation with **NHipster `4.2.0`** (`/tmp/bloom-nhipster-poc`) and **CRUDForge `1.0.3`** (`/tmp/bloom-crudforge-poc`); documented all compatibility findings and required adaptations in `docs/architecture/jdl-compatibility-report.md` and `docs/architecture/crudforge-compatibility.md`.
- Implemented production-ready `LifeAreasModule` (`backend/server/src/modules/life-areas/`) adhering to all approved Stage 0 standards:
  - Numeric PK (`AuditableOwnedEntity`), server-derived `ownerId` (cross-user access returns `404`), optimistic locking (`version` → `409`), soft deletion (`deletedAt`), ADR-002 JSON envelope pagination + allow-listed sort/filter/search, CRUDForge-compatible `PUT /:id` + `PATCH /:id` + `POST /:id/archive`, complete Swagger/OpenAPI 3.0 annotations (`docs/api/openapi.json`).
- Added explicit reversible migration `1796000000000-CreateLifeAreasTable.ts` + `typeorm:migration:revert` script; verified `up`, `revert`, and re-apply on PostgreSQL 18.6.
- Added unmocked E2E suite `backend/server/e2e/life-area.e2e-spec.ts` (30/30 E2E tests, 19/19 unit tests, 0 prod vulnerabilities).
- Reconciled outdated UUID references in `docs/database/database-design.md` and `docs/api/api-design-standards.md` to numeric PKs (ADR-001).

---

## 2. Pull Request & Review Gate

- **Stage 1 PoC PR** targets `development` (linked to `#3` and `#7`) and is intentionally kept **OPEN** pending Product Owner review of the NHipster/CRUDForge compatibility findings and `LifeArea` reference implementation.
- **Do NOT generate the remaining 23 entities** until the Stage 1 PoC PR is reviewed and merged into `development`.
- **Never merge to `main`** without explicit Product Owner approval.

## 3. Codex independent review and continuation

- **Implementation owner:** Google Antigravity. **Reviewer:** Codex.
- **Reviewed branch and commit:** `feature/jdl-domain-foundation`, `aa1bac3b33b6c724a9d5b2426ae4e4fba8098df6`.
- **Pull request:** [#14 against development](https://github.com/MS-Official/Bloom/pull/14).
- **Decision:** Keep PR #14 open. Antigravity completed the JDL and LifeArea draft. A concurrent write review against disposable SQLite and PostgreSQL 18.6 databases confirmed that two valid edits starting at version 1 both succeed and the second overwrites the first and resets the version.
- **Validation:** Isolated clean install, compilation, 19 unit tests and 30 HTTP end-to-end tests passed. OpenAPI export matched the tracked file. A fresh production audit found zero vulnerabilities and the full audit found 19 moderate development-only entries. PostgreSQL 18.6 migration, rollback and reapplication passed independently, with table and partial unique-index assertions. The [GitHub Actions run](https://github.com/MS-Official/Bloom/actions/runs/46154667731) passed backend validation, the production dependency audit and the PostgreSQL job. That workflow applies migrations twice and exports OpenAPI without asserting equality to the checked-in file.
- **Continue:** Replace the read/check/save sequence with an atomic owner-scoped, live-row conditional write. Add a PostgreSQL test that proves one success, one 409 and a monotonic version. Cover archive/delete interactions and concurrent duplicate-name conflicts. Exercise migration rollback and reapplication in CI with schema assertions and compare generated OpenAPI with the tracked contract. Fix PATCH null/blank validation and descending ID sort. At line 313 of the master JDL, the pinned NHipster parser rejects `pagination * with pagination`. The same file parses with `paginate * with pagination`, and a disposable LifeArea slice using that keyword generates with the documented deprecation warning. Correct the compatibility report and automate a parser check. [Detailed review](https://github.com/MS-Official/Bloom/pull/14#issuecomment-7241275986)
- **Generation:** The master JDL has 14 MVP and 10 Release 2 entities. The two generator reports document manual experiments. Independent CRUDForge entity-only generation verified PUT and numeric identifiers. The generated service still requires explicit endpoint configuration and the envelope adapter. Verify version propagation with an adapter fixture. Reusable extraction scripts and their fixtures are absent from this head. Establish that tooling before expanding generation to the remaining waves.
- **Next gate:** Antigravity pushes corrections, then Codex independently re-reviews the new head. Keep linked issues open until their acceptance criteria pass. Wait for validated Wave 1 integration before treating later waves as ready. Preserve the approved architecture and confirm outstanding retention and access policy decisions with the product owner. The Project tracks PR #14. Issue #3 is In progress pending corrections, issue #7 remains In progress and issue #1 is Done. Only PR #14 is open.

## 4. PR #14 Codex Review Corrections (Antigravity)

All blocking and non-blocking technical findings from Codex review (`#issuecomment-7241275986` on `aa1bac3`) have been resolved on `feature/jdl-domain-foundation`:

1. **Atomic optimistic locking (`life-area.service.ts`):** Replaced read-check-save with single atomic conditional `UPDATE ... WHERE id = :id AND owner_id = :ownerId AND deleted_at IS NULL [AND version = :expectedVersion]` with `version = "version" + 1` across `PUT`, `PATCH`, `POST /archive`, and `DELETE`. Verified on real PostgreSQL 18.6 (`e2e/life-area.postgres.e2e-spec.ts`): concurrent version-1 edits yield exactly one `200` (`version = 2`) and one `409`.
2. **PostgreSQL migration rollback + OpenAPI drift CI (`.github/workflows/backend-ci.yml`):** `postgres-migrations` now runs `migration:run` → `psql` schema/constraint/index assertions → `migration:revert` → `psql` removal assertions → `migration:run` → re-assertion → real PostgreSQL 18.6 concurrency E2E tests (`test:e2e:postgres`). `validate` now runs `git diff --exit-code ../docs/api/openapi.json` to fail on any OpenAPI drift.
3. **Concurrent duplicate active names (`life-area.service.ts`):** Mapped PostgreSQL `23505` / `uq_life_areas_owner_name_active` to structured `409 Conflict` across concurrent creates and renames (verified on real PostgreSQL 18.6).
4. **PATCH null & blank-name validation (`create-life-area.dto.ts`, `update-life-area.dto.ts`):** Used `@ValidateIf((_, v) => v !== undefined)` on non-nullable fields (`name`, `sortOrder`, `isArchived`) and `@Transform(trim)` on `name` so explicit `null` and whitespace-only strings return structured `400` while nullable fields (`description`, `icon`, `colorHex`) preserve `null` clearing.
5. **Sort tiebreaker (`life-area.service.ts`):** Only appends `id ASC` tiebreaker when `sortField !== 'id'`; asserted `id,ASC` and `id,DESC` across pagination boundaries.
6. **Pinned NHipster JDL grammar (`backend/jdl/Bloom.jdl:313`):** Restored `paginate * with pagination` (verified 24/24 entities parsed by pinned `generator-jhipster-nodejs@4.2.0` via `backend/jdl/scripts/validate-jdl.mjs`).
7. **Reusable JDL automation (`backend/jdl/scripts/`):** Added `jdl-utils.mjs`, `extract-jdl.mjs`, `validate-jdl.mjs`, and `jdl-utils.test.mjs` (7/7 tests passing, including CRUDForge envelope/version adapter contract).
8. **Access policy documented:** Every authenticated user may manage only their own `LifeArea` records (`owner_id = currentUser.id`); `RolesGuard` remains wired for future role-restricted routes.

- **Status:** PR #14 remains **OPEN** on `feature/jdl-domain-foundation` awaiting independent Codex re-review. Do not start Wave 2 or merge to `development`/`main`.

## 5. Final independent review of the corrected head

PR #14 at `f390e982a189f110d7daba41eb6df13ae7e10599` remains open and Issue #3 is In progress. Same-version checks passed in PostgreSQL. The independent review reproduced a response race and confirmed that omitted versions allow both writes to succeed. Portable pinned parser enforcement and actual generated-client integration are also pending. See the [findings matrix and Antigravity correction prompt](wave-1-final-review.md). Wave 2 planning and implementation remain gated on Wave 1 integration.

## 6. Final PR #14 Concurrency, Generator & Contract Corrections (Antigravity)

All five findings from Codex's final review (`#issuecomment-7241822627` on `f390e982`) have been resolved on `feature/jdl-domain-foundation`:

1. **Mutation response isolation (`life-area.service.ts`, `life-area.mapper.ts`):** PostgreSQL mutations (`PUT`, `PATCH`, `POST /:id/archive`) now return the exact committed row via single-statement `UPDATE ... RETURNING` (zero post-update `findOne`), and SQLite test runs wrap `UPDATE` + read inside a single write transaction. Verified with real PostgreSQL 18.6 interleaved sequential-write and update-versus-delete response-isolation E2E tests (`6/6` passed).
2. **Mandatory optimistic concurrency (`update-life-area.dto.ts`, `life-area.controller.ts`, `life-area.service.ts`, `docs/api/openapi.json`):** `version` is now a mandatory positive integer (`@IsDefined()`, `@IsInt()`, `@Min(1)`) on `PUT`, `PATCH`, `POST /:id/archive`, and `DELETE /:id?version=N`. Missing, `null`, `0`, negative, fractional, or non-integer versions return structured HTTP `400`; stale live versions return `409`; missing/foreign/deleted records return `404`.
3. **Mandatory pinned NHipster 4.2.0 parser in Linux CI (`validate-jdl.mjs`, `.github/workflows/backend-ci.yml`):** Removed silent fallback when Homebrew path is absent. CI provisions `generator-jhipster-nodejs@4.2.0` (nested `generator-jhipster@9.4.0`) and `@team-codeme/crud-forge@1.0.3` in an isolated `/tmp/bloom-generators` directory outside `backend/`. `validate-jdl.mjs` asserts exact pinned versions and fails non-zero if the parser is missing or rejects invalid JDL (verified by negative subprocess regression tests).
4. **Actual CRUDForge 1.0.3 generated-client contract E2E (`crudforge-client.e2e-spec.ts`):** Generates a disposable `LifeArea` client with `@team-codeme/crud-forge@1.0.3`, transpiles and instantiates the real generated `LifeAreaService` with a Bloom adapter/interceptor harness, and exercises live `401`, `POST` (`id: null`), `GET` list envelope + `X-Total-Count`, `GET /:id`, `PUT`, `PATCH`, `archive`, `409`, unversioned `400`, cross-user `404`, and versioned `DELETE` against NestJS (`6/6` E2E suites, `34/34` tests passed).
5. **Safe JDL relationship transformation (`jdl-utils.mjs`, `jdl-utils.test.mjs`):** Malformed/unsupported relationship syntax now emits explicit `error` diagnostics instead of being silently skipped; optional relationships to unselected entities emit explicit `info` diagnostics; CRUDForge 1.0.3 `required` relationship limitation emits an explicit `warning` diagnostic; verified deterministically on a `Goal` + `Milestone` + `Task` slice (`8/8` JDL tests passed).

- **Status:** PR #14 remains **OPEN** on `feature/jdl-domain-foundation` and Issue #3 remains **In progress** awaiting independent Codex re-review. Wave 2 remains paused.

## 7. Independent verification of 4069020

Codex reviewed `406902035d658a664dfc87298f73b65e46fa18e4` on PR #14. The original response race and Linux parser issue are resolved, and the generated-client contract tests passed. The new PostgreSQL boundary regression returned 500 on all four LifeArea mutations for integer values outside PostgreSQL's range. Issue #3 remains In progress. No integration or Wave 2 planning proceeded. Continue with the [focused correction prompt and verification matrix](wave-1-final-review.md#independent-verification-of-4069020). [PR review](https://github.com/MS-Official/Bloom/pull/14#issuecomment-7242613325)

## 8. Final Version Boundary, Overflow Guard & API Contract Alignment (Antigravity)

Resolved the remaining blocking version-boundary finding from Codex's review (`#issuecomment-7242613325` on `4069020`):

1. **Shared signed 32-bit version bounds (`backend/server/src/common/validation/version.util.ts`):** Defined `MIN_ENTITY_VERSION = 1`, `MAX_ENTITY_VERSION = 2147483647`, `isValidEntityVersion`, `assertValidEntityVersion`, and `parseStrictEntityVersionQuery`, applied identically across `UpdateLifeAreaDto`, `ReplaceLifeAreaDto`, `ArchiveLifeAreaDto`, `DeleteLifeAreaQueryDto`, and `LifeAreaService` (with `minimum: 1`, `maximum: 2147483647` emitted in `docs/api/openapi.json`). Added unit tests in `backend/server/test/common/version.util.spec.ts`.
2. **Atomic maximum-version overflow protection (`life-area.service.ts`):** Added `.andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })` to all conditional `UPDATE` predicates (`PUT`, `PATCH`, `archive`, `DELETE`). Records at stored version `2147483647` remain unchanged and return structured HTTP `409 Conflict` (`"Version exhausted: record has reached maximum version 2147483647 and cannot be incremented further"`) rather than PostgreSQL overflow error `22003` / HTTP `500`, while foreign/missing/deleted records continue to return `404`.
3. **API contract & OpenAPI alignment:** Updated `docs/api/api-contract-specification.md` (mandatory bounded version `[1, 2147483647]`, version locations, exact `400`/`404`/`409` conflict/exhaustion semantics, `UPDATE ... RETURNING` response isolation, numeric `id` example) and regenerated `docs/api/openapi.json`.
4. **PostgreSQL 18.6 boundary & overflow E2E coverage (`life-area.postgres.e2e-spec.ts`):** Expanded suite to `8/8` passing tests covering all invalid/out-of-range/unsafe versions (`missing`, `null`, `0`, `-1`, `1.5`, `2147483648`, `9007199254740992`, non-numeric and overflow strings) across `PUT`, `PATCH`, `archive`, and `DELETE`, plus explicit stored-version `2147483647` overflow protection.

- **Status:** PR #14 remains **OPEN** on `feature/jdl-domain-foundation` and Issue #3 remains **In progress** awaiting independent Codex re-review. Wave 2 remains paused.

## 9. Wave 1 Post-Merge Completion & Wave 2 (`UserProfile`) Preparation

- **Wave 1 Integration:** Codex independently verified `97606052cacd3d4dd9da8870ebebd119b7db17be`, resolved review conversations, and merged **PR #14** into `development` (`cf9a7059393b7f7363933ecf0af93177597a9727`) on 29 November 2026.
- **Post-Merge CI:** `Backend CI` run [#46235281915](https://github.com/MS-Official/Bloom/actions/runs/46235281915) on `development` (`cf9a705`) **PASSED** all 3 checks (`Backend validation`, `PostgreSQL migration validation`, `Production dependency audit`).
- **GitHub Project 6 Reconciliation:**
  - PR #14: **Merged** & **Done** on Project 6.
  - Issue #3: **Closed** & **Done**.
  - Issue #7: Remains **Open** & **In progress** (broader privacy, sync, and client-build checks remain).
  - Issue [#16](https://github.com/MS-Official/Bloom/issues/16) (`Wave 2: Implement UserProfile singleton module`): Created, labeled `enhancement`, added to Project 6 as **Ready** (`P1`, `M`).
- **Consolidated Reference Standards:** `docs/architecture/backend-development-standards.md` and `docs/development/entity-generation-guide.md` now codify the validated Wave 1 `LifeArea` standard (`AuditableOwnedEntity`, `version.util.ts` `[1..2147483647]`, `UPDATE ... RETURNING`, `version < 2147483647` overflow guard, relationship ownership checks, reversible migrations, OpenAPI zero-drift, NHipster 4.2.0 / CRUDForge 1.0.3 verification).
- **Wave 2 Plan (`UserProfile`):** Documented in `docs/development/wave-2-user-profile-plan.md` (proposed branch `feature/user-profile`). Implementation is **paused** pending Product Owner confirmation of decisions D-1 through D-4.

## 10. Wave 2 (`UserProfile`) Implementation & Handover for Independent Codex Review

- **Branch:** `feature/user-profile` (dependent on docs PR [#17](https://github.com/MS-Official/Bloom/pull/17) `docs/wave-1-closure-wave-2-plan`, targeting `development`)
- **Linked Issue:** [#16](https://github.com/MS-Official/Bloom/issues/16) (moved to **In review** on Project 6)
- **Approved Decisions Implemented (D-1..D-5):**
  - **D-1:** Lazy idempotent provisioning via `GET /api/profile` (`UNIQUE (owner_id)` + `ON CONFLICT DO NOTHING`, `Cache-Control: no-store`); `PUT`/`PATCH` return `404` before initialization.
  - **D-2:** Cross-user/archived/soft-deleted `defaultLifeAreaId` rejected with uniform `400`; `FOR SHARE` lock on `life_areas` (canonical lock order `life_areas` → `user_profiles` prevents deadlocks); subsequent archive preserves preference; subsequent soft-delete clears `defaultLifeAreaId` to `null` transactionally and increments `UserProfile.version` once (rolling back with `409` if profile is at `2147483647`).
  - **D-3:** Strictly singleton `GET`/`PUT`/`PATCH /api/profile` (no collection, arbitrary ID lookup, public create, or public delete).
  - **D-4:** Strict 24-hour `HH:mm` quiet hours, paired or both `null`, overnight allowed, identical rejected, validated on merged `PATCH` state + DB `CHECK` constraint.
  - **D-5:** `'UTC'` backend default, canonical IANA timezone + BCP-47 locale validation.
- **Validation:** `build:app` passed, ESLint `0 errors`, Unit `9/9` (`27/27`), HTTP E2E + actual CRUDForge 1.0.3 client (`LifeArea` + `UserProfile`) `8/8` (`40/40`), PostgreSQL 18.6 migration up/down/up + `test:e2e:postgres` `2/2` (`13/13`), JDL `8/8` + pinned NHipster `4.2.0` (`24/24` entities), OpenAPI zero drift, prod audit `0 vulnerabilities` (19 moderate dev-only findings unchanged).
- **Next Gate:** Independent Codex review of the Wave 2 PR head SHA. Keep PR open and Wave 3 paused until Codex review and integration complete.
