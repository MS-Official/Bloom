# Bloom — Backend Implementation Roadmap

- **Project:** Bloom (`MS-Official/Bloom`)
- **Approach:** Backend-First Modular Monolith, aligned for future CRUDForge frontend generation
- **Current State:** Phase 1/2 Security & Stabilization (Issue #1) complete; Phase 3 Architecture & Planning complete. **Business module implementation is gated on Product Owner approval of product requirements and database design.**

---

## 1. Approval Gate (Required Before Phase 4 Begins)

Before writing any business entities or migrations, Product Owner sign-off is required on:
1. **Product Requirements & Domain Model (PRD / ERD):** Exact business modules, entities, relationships, user roles, and custom workflows.
2. **Architecture Decisions (AD-1 to AD-5):**
   - **AD-1:** Primary key type for new entities (`UUID` recommended vs. auto-increment integer).
   - **AD-2:** Pagination response format (JSON envelope `{ data, meta }` recommended vs. JHipster headers).
   - **AD-3:** Structured field-level validation error responses (`ErrorResponseDto`).
   - **AD-4:** Soft delete (`deletedAt`) vs. hard delete policy.
   - **AD-5:** Securing or restricting `GET /api/users` (currently public).
3. **CRUDForge Verification (VQ-1 to VQ-8):** Confirm exact OpenAPI, pagination, PK, filtering, and auth expectations of the target CRUDForge tool (see [crudforge-compatibility.md](../architecture/crudforge-compatibility.md)).

---

## 2. Recommended Implementation Sequence

### Stage 0 — Platform & Contract Foundation (Pre-Business Modules)
*Goal: Establish shared building blocks and resolve existing OpenAPI/platform gaps without adding business modules yet.*
1. Create `src/common/` shared kernel:
   - `AuditableEntity` base class (`timestamptz` audit columns, optional `deletedAt`).
   - `PageQueryDto`, `PaginatedResponseDto<T>`, `ErrorResponseDto`, and safe allow-listed `Sort` builder.
   - Global `HttpExceptionFilter` and upgraded `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`, field-level error formatting).
2. Fix existing JHipster contract bugs:
   - Fix `HeaderUtil.addPaginationHeaders` total-pages calculation (`header-util.ts`).
   - Add `exposedHeaders` (`X-Total-Count`, `Link`, `Authorization`) to CORS in `main.ts`.
   - Fix missing OpenAPI annotations (`isArray: true`, `@ApiQuery`, `JwtTokenResponseDto`, hide unimplemented 500 endpoints with `@ApiExcludeEndpoint()`).
   - Fix `ManagementController.info()` to reflect actual `BACKEND_ENV`.
3. Add standalone `npm run openapi:export` script to generate `openapi.json` for CI and CRUDForge.
4. Security hardening follow-ups:
   - Add `helmet` and `@nestjs/throttler` (rate limiting on `/api/authenticate` and `/api/register`).
   - Apply PO decision on `GET /api/users` (AD-5).
   - Add GitHub Actions CI workflow (`npm audit --omit=dev`, `build:app`, `test:server`, `test:server:e2e`, `openapi:export`).

### Stage 1 — Reference Entity & CRUDForge Spike (1 Vertical Slice)
*Goal: De-risk CRUDForge integration end-to-end before building the full domain.*
1. Implement the first, simplest core business entity following [backend-development-standards.md](../architecture/backend-development-standards.md) (`src/modules/<first-entity>/`, explicit TypeORM migration, ownership enforcement, unit + E2E tests).
2. Export `openapi.json` and run a **CRUDForge generation dry-run** to verify list/detail/create/edit/delete screens, pagination, sorting, filtering, validation errors, and JWT auth integration.
3. Adjust shared conventions in `src/common/` if CRUDForge surfaces any contract mismatch.

### Stage 2 — Core Domain Reference & Catalog Modules
*Goal: Implement foundational master-data / lookup modules with minimal upstream dependencies.*
- Entities with no or few foreign keys (e.g., categories, profiles, settings, catalog items — exact list from approved PRD/ERD).
- Explicit migrations (`up` & `down`), indexes on FKs and search/filter columns, unit + E2E tests per module.

### Stage 3 — Core Transactional & User-Owned Modules
*Goal: Implement primary user workflows and relational entities.*
- Entities referencing `jhi_user` (`ownerId`) and Stage 2 catalog entities.
- Strict service-layer ownership enforcement, atomic transactions for multi-table writes, and custom business action endpoints (`POST /api/<resources>/:id/<action>`).

### Stage 4 — Cross-Cutting Workflows, Reporting & Auth Completion
*Goal: Add aggregate/reporting APIs and complete deferred account features.*
- Dashboard / summary read endpoints (explicit DTOs, indexed queries).
- Account activation & password reset flows (if required by product scope, with real mail provider integration).
- Full OpenAPI contract freeze (`openapi.json`) for full CRUDForge frontend generation.

### Stage 5 — Pre-Release Hardening & Frontend Integration
*Goal: Final verification before frontend generation and production rollout.*
- Verify Docker production build (`backend/Dockerfile` + `docker/app.yml`) and PostgreSQL migration/rollback on a clean database.
- Review `npm audit --omit=dev` (must remain `0 vulnerabilities`) and evaluate removing JHipster scaffolding `devDependencies` to clear remaining dev advisories.
- Hand off frozen OpenAPI specification to CRUDForge for frontend generation.

---

## 3. Outstanding Security & Technical Risks

| Risk | Severity | Current Status | Planned Mitigation |
| --- | --- | --- | --- |
| Public `GET /api/users` exposes user emails & authorities without auth | High | Open (preserved for JHipster compatibility) | Resolve in Stage 0 (AD-5: require `AuthGuard` or restrict projection) |
| No rate limiting on `/api/authenticate` and `/api/register` | Medium | Open | Add `@nestjs/throttler` in Stage 0 |
| Missing `helmet` HTTP security headers (CSP, HSTS, X-Frame-Options, etc.) | Medium | Open (`X-Powered-By` already disabled) | Add `helmet` in Stage 0 |
| Unimplemented `AccountController` endpoints (`/api/activate`, `/api/account/reset-password/*`) return HTTP 500 | Medium | Open | Exclude from Swagger in Stage 0; implement or remove per PRD in Stage 4 |
| `Sort.asOrder()` accepts unvalidated property names | Medium | Open (in existing `pagination.entity.ts`) | Replace with allow-listed sort utility in Stage 0 |
| `ValidationPipe` lacks `whitelist: true` and strips field-level errors | Medium | Open | Upgrade globally in Stage 0 (AD-3) |
| 56 `devDependencies` audit advisories (`generator-jhipster`, `jest`, `rimraf`, `eslint`, `nodemon`) | Low (dev-only) | Open (0 prod vulnerabilities) | Remove JHipster generator devDeps once scaffolding is complete; track upstream dev tool updates |
| Existing local Docker PostgreSQL container still uses pre-fix `trust` auth + anonymous volume | Low (local dev) | Documented | Developers migrate using backup/restore steps in [backend-development-setup.md](../setup/backend-development-setup.md) |
| Unverified CRUDForge OpenAPI dialect/assumptions (VQ-1 to VQ-8) | High (schedule risk) | Open | Validate via Stage 1 single-entity CRUDForge spike before scaling |
