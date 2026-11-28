# Bloom — Architecture Decision Records (ADRs)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Status Legend:** `Adopted (Baseline)` | `Proposed — PO Review Required (CRUDForge Impact)`

---

## ADR-001 (AD-1): Primary Key Strategy for Business Entities
- **Status:** **Proposed — PO Review Required (CRUDForge Impact)**
- **Proposed Baseline:** Use `UUID` (`@PrimaryGeneratedColumn('uuid')`) for all new business entities while preserving `jhi_user.id` (`SERIAL`) and `jhi_authority.name` (`varchar`).
- **Rationale:** Prevents sequential ID enumeration across user-owned records and supports offline client-generated IDs in Release 2 sync.
- **Evidence-Based Trade-off (`@team-codeme/crud-forge@1.0.3`):** Direct inspection of CRUDForge `1.0.3` templates (`_entity_.model.ts.ejs:27`, `_entity_.service.ts.ejs:61,104`, `_entity_-list.component.ts.ejs:275`) confirms CRUDForge hardcodes `id: number` and calls `Number(id)` on edit routes.
- **Options for PO Approval:**
  - **Option A (Recommended for Bloom's UUID + Offline goals):** Keep `UUID` on the backend and adapt/patch the generated CRUDForge `id` typing (`string`) during the Stage 1 `LifeArea` spike (or upgrade CRUDForge when UUID support lands).
  - **Option B (Zero-friction CRUDForge `1.0.3`):** Use `bigint`/`SERIAL` integer PKs for CRUDForge-managed entities and rely on `owner_id` isolation to prevent IDOR.

## ADR-002 (AD-2): Pagination Response Contract
- **Status:** **Proposed — PO Review Required (CRUDForge Impact)**
- **Proposed Baseline:** Prefer JSON envelope pagination (`{ data, meta: { page, size, total, totalPages } }`), subject to CRUDForge verification.
- **Evidence-Based Trade-off (`@team-codeme/crud-forge@1.0.3`):** Direct inspection of `_entity_-list.component.ts.ejs:306-307` and `_entity_.service.ts.ejs:34,101` confirms CRUDForge `1.0.3` expects a **raw JSON array body** (`HttpResponse<IEntity[]>`) with **`X-Total-Count` HTTP response header** and `0`-based `page`/`size`.
- **Options for PO Approval:**
  - **Option A (Zero-friction CRUDForge `1.0.3`):** Use raw array + corrected `X-Total-Count` & `Link` headers (with CORS `exposedHeaders`) across all CRUD list endpoints.
  - **Option B (JSON Envelope + Adapter):** Return `{ data, meta }` from NestJS and add a tiny Angular `HttpInterceptor` in the frontend that maps `{ data, meta.total }` → `HttpResponse` body + `X-Total-Count` header for CRUDForge services.

## ADR-003 (AD-3): Structured Field-Level Validation Errors
- **Status:** **Adopted (Baseline)**
- **Decision:** Replace the generic `'Validation error'` string in `ValidationPipe` with a global `HttpExceptionFilter` returning `ErrorResponseDto` (`statusCode`, `error`, `message`, `details: [{ field, constraints }]`, `path`, `timestamp`), with `whitelist: true`, `forbidNonWhitelisted: true`, and `transform: true`.

## ADR-004 (AD-4): Soft Deletion & Explicit Retention Policies
- **Status:** **Adopted (Baseline)**
- **Decision:** All user-owned business entities use `@DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })` for gentle undo and offline sync tombstones, paired with `DataDeletionRequest` (`SOFT_DELETED_PURGE` and 14-day grace-period `FULL_ACCOUNT` erasure) and 30-day soft-delete retention.

## ADR-005 (AD-5): Protect User Information Endpoints
- **Status:** **Adopted (Baseline)**
- **Decision:** Protect `GET /api/users` with `AuthGuard` and return a restricted `PublicUserSummaryDto` (`id`, `login` only — no `email`, `authorities`, or audit metadata). Preserve `/api/authenticate`, `/api/account`, and `/api/admin/users/**`.

## ADR-006: Modular Monolith & Technology Stack Preservation
- **Status:** **Adopted (Baseline)**
- **Decision:** Keep NestJS 12, TypeScript, TypeORM 1.1, PostgreSQL 18, JWT auth, and OpenAPI 3.0 in a single deployable Modular Monolith. No microservices or extra brokers/databases introduced in MVP.

## ADR-007: Dual Schema Alignment (OpenAPI 3.0 + JDL/GDL for CRUDForge)
- **Status:** **Adopted (Evidence-Based)**
- **Decision:** Maintain **OpenAPI 3.0** (`/api/v2/api-docs-json` + `openapi.json`) as the authoritative runtime API contract, and maintain a companion `.jdl`/`.gdl` schema file for `@team-codeme/crud-forge@1.0.3` (which parses JDL/GDL rather than OpenAPI) when scaffolding entity models/services.
