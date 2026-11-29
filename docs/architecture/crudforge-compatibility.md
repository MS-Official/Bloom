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

---

## 3. Verified Generated-Client Interoperability Contract (`crudforge-client.e2e-spec.ts`)

An automated E2E contract test (`backend/server/e2e/crudforge-client.e2e-spec.ts`) invokes the **actual pinned `@team-codeme/crud-forge@1.0.3` CLI** in a disposable temporary workspace, transpiles the real generated `LifeAreaService`, and executes it against the live NestJS `LifeAreasModule` HTTP server.

### Verified Limitations & Required Customizations for Future Frontend Generation

| Limitation in Generated CRUDForge 1.0.3 Output | Required Bloom Customization | Verified in E2E |
| --- | --- | --- |
| Default `resourceUrl` uses microservice prefix `/services/life-area/api/life-areas` | Angular `HttpInterceptor` rewrites `/services/<entity>/api/...` → `/api/...` (or set `api.microservice: ""` + `api.baseUrl: /api`) | Yes |
| `NewLifeArea` sends `{ id: null, ... }` on `POST` and read-only audit fields on `PUT` | Angular `HttpInterceptor` strips `id: null` on `POST` and strips `createdBy/Date`, `lastModifiedBy/Date` on `POST`/`PUT` for NestJS `forbidNonWhitelisted: true` | Yes |
| `query()` expects raw array + `X-Total-Count` header | Angular `HttpInterceptor` unwraps ADR-002 `{ data, meta }` → `body = data`, `X-Total-Count = String(meta.total)` | Yes |
| Generated `ILifeArea` does not declare `version` | Add `version?: number;` inside `// cforge-custom-code-start:model-additions` merge zone and propagate `version` on all mutations | Yes |
| Generated service has no `PATCH`, `archive`, or versioned `DELETE` (`delete(id)` omits `?version=`) | Extend generated service with `partialUpdate(id, dto)`, `archive(id, version)`, and `deleteWithVersion(id, version)` | Yes |
| CRUDForge 1.0.3 parser rejects `required` inside JDL relationship declarations | `extract-jdl.mjs --target crudforge` emits an explicit `warning` diagnostic when omitting `required`; enforce required relation validation on the backend and in Angular form merge zones | Yes |
| Error responses must preserve structured `400`/`401`/`404`/`409` payloads | Interceptor passes `ErrorResponseDto` through unchanged for field-level `400` and optimistic-lock `409` handling | Yes |

---

## 4. Wave 2 `UserProfile` Singleton Client Verification (`crudforge-profile-client.e2e-spec.ts`)

- Verified actual `@team-codeme/crud-forge@1.0.3` generation of `UserProfile` (`IUserProfile`, `WeekStartDay`, `ThemePreference`, `UserProfileService`).
- **Generated vs Adapter Boundary:** CRUDForge generates plural collection methods (`create`, `query`, `find(id)`, `update(payload)`, `delete(id)`) targeting `/services/user-profile/api/user-profiles`. For Bloom's singleton `/api/profile` contract (D-3), the future Ionic Angular frontend reuses the generated `IUserProfile` model (adding `version?: number` and `defaultLifeAreaId?: number | null` in `cforge-custom-code-start:model-additions`) and date/response converters, wrapped by a thin `ProfileService` singleton adapter exposing only `getProfile()`, `replaceProfile(dto)`, and `updateProfile(dto)` against `/api/profile` (zero plural `/api/user-profiles` calls).
- **Onboarding Time-Zone Detection (D-5):** Backend defaults new profiles to `'UTC'`. During future Ionic Angular onboarding, the client may detect `Intl.DateTimeFormat().resolvedOptions().timeZone` and submit it via `PATCH /api/profile` with the current `version`.
