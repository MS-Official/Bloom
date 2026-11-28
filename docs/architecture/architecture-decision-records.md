# Bloom — Architecture Decision Records (ADRs)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Status Legend:** `Approved (Product Owner)` | `Adopted (Baseline)` | `Pending Product Owner Approval`

---

## ADR-001 (AD-1): Primary Key Strategy for Business Entities
- **Status:** **Approved (Product Owner)**
- **Decision:** Use **numeric (`SERIAL` / auto-increment `integer`) primary keys** (`@PrimaryGeneratedColumn('increment') id: number`) for all new business entities (`AuditableOwnedEntity`), matching `jhi_user.id` and ensuring zero-friction compatibility with `@team-codeme/crud-forge@1.0.3` (which hardcodes `id?: number` and `Number(id)`).
- **Security & Offline Notes:** Cross-user ID enumeration is prevented via mandatory service/DB `owner_id` isolation (`assertOwnedOrNotFound` returning `404`). For Release 2 offline client-created records, clients will use temporary local client IDs mapped to server-assigned numeric IDs during `POST /api/sync/push`.

## ADR-002 (AD-2): Pagination Response Contract
- **Status:** **Approved (Product Owner)**
- **Decision:** Standardize all new business list endpoints on a **JSON envelope** (`PaginatedResponseDto<T>`: `{ data: T[], meta: { page, size, total, totalPages } }`) with `0`-based `page`, bounded `size` (`1..100`), and allow-listed `sort` (`parseSortParam`).
- **CRUDForge Integration:** A lightweight Angular `HttpInterceptor` adapter in the future frontend will unwrap `{ data, meta.total }` into `HttpResponse` body + `X-Total-Count` header for `@team-codeme/crud-forge@1.0.3` generated list components.
- **IAM Compatibility:** Preserved legacy IAM endpoints (`/api/users`, `/api/admin/users`) keep their existing array + `X-Total-Count` / `Link` header format (with corrected total-pages calculation in `HeaderUtil` and CORS `exposedHeaders`).

## ADR-003 (AD-3): Structured Field-Level Validation Errors
- **Status:** **Approved & Implemented (PR #11)**
- **Decision:** Global `HttpExceptionFilter` + `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` returning `ErrorResponseDto` (`statusCode`, `error`, `message`, `details: [{ field, constraints }]`, `path`, `timestamp`), with sanitized 500 responses and safe PostgreSQL constraint mapping (`23505` → 409, `23503` → 400).

## ADR-004 (AD-4): Soft Deletion & Retention Policies
- **Status:** **Implemented (Base Entity) / Retention Windows Pending PO Confirmation**
- **Decision:** `AuditableOwnedEntity` includes `@DeleteDateColumn({ name: 'deleted_at' })` and `@VersionColumn()`. Specific retention windows (proposed: 30-day soft delete, 72h export expiry, 14-day full-account erasure grace period) remain pending final PO sign-off before PrivacyModule implementation.

## ADR-005 (AD-5): Protect User Information Endpoints
- **Status:** **Approved & Implemented (PR #11)**
- **Decision:** `GET /api/users` requires `AuthGuard` and returns `PublicUserSummaryDto` (`id`, `login` only). Existing `/api/authenticate`, `/api/account`, and `/api/admin/users/**` contracts are preserved.

## ADR-006: Unsupported Account Stubs
- **Status:** **Approved & Implemented (PR #11)**
- **Decision:** Keep `/api/activate`, `/api/account/reset-password/init`, and `/api/account/reset-password/finish` returning HTTP 500 for backward compatibility, and hide them from OpenAPI/Swagger via `@ApiExcludeEndpoint()` until email-verified flows are implemented in Release 2.

## ADR-007: Dual Schema Alignment (OpenAPI 3.0 + JDL/GDL for CRUDForge)
- **Status:** **Adopted & Implemented (PR #12)**
- **Decision:** Maintain deterministic **OpenAPI 3.0** (`docs/api/openapi.json` via `npm run openapi:export -w server`) as the runtime API contract and companion `.jdl`/`.gdl` files for `@team-codeme/crud-forge@1.0.3` entity-only generation.
