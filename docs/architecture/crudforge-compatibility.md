# Bloom — CRUDForge Frontend Generation Compatibility

- **Project:** Bloom (`MS-Official/Bloom`)
- **Verified Tool:** `@team-codeme/crud-forge@1.0.3` (empirically tested in isolated `/tmp/bloom-crudforge-poc` against `LifeArea`)
- **Approved Architecture Alignment:** ADR-001 (Numeric PKs), ADR-002 (JSON envelope + Angular `HttpInterceptor` adapter), ADR-003 (`ErrorResponseDto`), ADR-006 (HTTP 500 account stubs hidden from OpenAPI), ADR-007 (OpenAPI 3.0 + companion CRUDForge JDL view).

---

## 1. Verified Compatibility Matrix (`@team-codeme/crud-forge@1.0.3`)

| Dimension | CRUDForge `1.0.3` Behavior (Verified) | Bloom Backend Contract (`LifeArea` PoC) | Integration Mechanism |
| --- | --- | --- | --- |
| **Input Schema** | Parses JDL/GDL (`entity Name { ... }`, `enum`, `relationship`); rejects `(table_name)`, `application`, `dto/service/pagination`, `with builtInEntity` | Master `backend/jdl/Bloom.jdl` + exported `docs/api/openapi.json` | Derive stripped CRUDForge `.jdl` (`@EnableAudit`, no `(table_name)` or `owner` relation) from `Bloom.jdl` |
| **Primary Keys** | Hardcodes `id?: number`, `find(id: number)`, `delete(id: number)`, `Number(id)` | `AuditableOwnedEntity.id: number` (`SERIAL` — ADR-001) | **100% native match** |
| **Pagination** | `0`-based `page`/`size`; expects raw array `HttpResponse<IEntity[]>` + `X-Total-Count` header | `PaginatedResponseDto<T>` (`{ data, meta: { page, size, total, totalPages } }` — ADR-002) | Angular `HttpInterceptor` unwraps `{ data, meta.total }` → `body = data`, `X-Total-Count = meta.total` |
| **Update Verb** | `PUT /api/<resources>/:id` with `id` in payload | Supports both `PUT /:id` (`ReplaceLifeAreaDto` accepts matching `id`) and `PATCH /:id` | **100% native match** |
| **Resource URL** | `${baseUrl}/${toKebabCase(entity.name)}s` (prepends `/services/<file>` if `api.microservice` unset) | `/api/life-areas` | Set `api.baseUrl: /api` and `api.microservice: ""` in `crudforge.config.yml` |
| **Authentication** | `auth.provider: none \| keycloak` only | NestJS JWT (`POST /api/authenticate` → `{ id_token }`, `GET /api/account`) | Use `auth.provider: none` + custom Angular JWT `AuthService` & `HttpInterceptor` |
| **UI Framework** | Angular 21 + Angular Material (Fuse) | Planned Ionic Angular + Capacitor frontend | Run `--mode entity-only` to generate models/services/forms without Fuse shell |
| **Validation Errors** | Displays server errors via form/snackbar | Structured `ErrorResponseDto` (`details: [{ field, constraints }]`) | Map `details` to Angular `FormGroup` field controls in shared error interceptor |
| **Audit & Ownership** | `@EnableAudit` hides `createdBy/Date`, `lastModifiedBy/Date` in forms | Server-derived `ownerId` + audit columns; client `ownerId` rejected (`400`) | Omit `owner` from CRUDForge JDL; backend enforces ownership via JWT |

---

## 2. Stage 1 Spike Verdict (`LifeArea`)
- `crudforge generate life-area.crudforge.jdl /tmp/bloom-crudforge-poc/out --mode entity-only --yes` succeeded cleanly (35 files in `0.06s`).
- `docs/api/openapi.json` accurately exposes all 7 `/api/life-areas` operations, `CreateLifeAreaDto`, `ReplaceLifeAreaDto`, `UpdateLifeAreaDto`, `LifeAreaResponseDto`, `PaginatedLifeAreaResponseDto`, and `ErrorResponseDto`.
- **Note on Pluralization for Future Entities:** Entities ending in `y` (e.g., `JournalEntry`, `FinanceCategory`) would be naively pluralized by CRUDForge as `journal-entrys` / `finance-categorys`; override `resourceUrl` in merge zones or configure explicit endpoints when those waves are generated.
