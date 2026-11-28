# Bloom — Backend Implementation Status

- **Last Updated:** 28 November 2026
- **Current Integration Branch:** `development` (`309c01e`)

| Stage 0 Task | Status | PR | Key Files |
| --- | :---: | :---: | --- |
| 1. Restrict public user data exposure (ADR-005) | **Done** | #11 | `public.user.controller.ts`, `public-user-summary.dto.ts` |
| 2. Standardize structured API error responses (ADR-003) | **Done** | #11 | `error-response.dto.ts`, `http-exception.filter.ts` |
| 3. Global DTO validation (whitelist, transform, field-level errors) | **Done** | #11 | `app.setup.ts`, `main.ts`, `account.controller.ts`, `user.dto.ts` |
| 4. Fix pagination math & standardize JSON envelope + sort allow-list (ADR-002) | **Done** | #12 | `header-util.ts`, `pagination.dto.ts` |
| 5. Configure CORS with `exposedHeaders` (`X-Total-Count`, `Link`, `Authorization`) | **Done** | #11 | `app.setup.ts`, `main.ts` |
| 6. Hide unsupported account stubs from Swagger (ADR-006) | **Done** | #11 | `account.controller.ts` |
| 7. Reusable user ownership & authorization enforcement | **Done** | #12 | `ownership.util.ts`, `ownership.util.spec.ts` |
| 8. Standardize entity audit base & numeric PK (ADR-001 / ADR-004) | **Done** | #12 | `auditable-owned.entity.ts` |
| 9. Real PostgreSQL 18.6 migration validation in GitHub Actions | **Done** | #12 | `.github/workflows/backend-ci.yml` |
| 10. Unmocked authorization & cross-user isolation tests | **Done** | #11, #12 | `stage0-security.e2e-spec.ts`, `ownership.util.spec.ts` |
| OpenAPI 3.0 deterministic export | **Done** | #12 | `scripts/export-openapi.ts`, `docs/api/openapi.json` |

### Next Planned Stage (Not Started — Gated on MVP Schema Sign-Off)
- **Stage 1:** `LifeAreasModule` + disposable CRUDForge `1.0.3` compatibility spike (`#3`).
- **Stage 2–4:** Remaining MVP business modules (`Profile`, `Goals`, `Tasks`, `Planning`, `Habits`, `Journal`, `Wellbeing`, `Reminders`, `Dashboard`, `Privacy`).
