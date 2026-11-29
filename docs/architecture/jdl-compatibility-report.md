# Bloom — JDL, NHipster 4.2.0 & CRUDForge 1.0.3 Compatibility Report

- **Master JDL:** `backend/jdl/Bloom.jdl`
- **Verified Generators:**
  - `generator-jhipster-nodejs@4.2.0` (`nhipster`, bundling `generator-jhipster@9.4.0`)
  - `@team-codeme/crud-forge@1.0.3` (`crudforge`)
- **PoC Entity:** `LifeArea` (generated in isolated `/tmp/bloom-nhipster-poc` and `/tmp/bloom-crudforge-poc` workspaces; zero generator packages installed into `backend/`).

---

## 1. JDL Syntax Validation & Corrections

| Finding | Location in `Bloom.jdl` | Generator Impact | Resolution |
| --- | --- | --- | --- |
| `paginate * with pagination` grammar | Line 313 | Pinned NHipster 4.2.0 (`generator-jhipster@9.4.0`) **rejects** `pagination * with pagination` at parse time, while `paginate * with pagination` parses all 24 entities cleanly (emitting only a deprecation warning). | **Kept** `paginate * with pagination` in `backend/jdl/Bloom.jdl`; automated via `backend/jdl/scripts/validate-jdl.mjs`. |
| `entity Name (table_name)` syntax | All 24 entities | Supported by NHipster 4.2.0; **rejected** by CRUDForge 1.0.3 (`empty-schema` / `syntax` error). | Keep in master `Bloom.jdl`; strip `(table_name)` when deriving CRUDForge `.jdl` inputs. |
| `application { ... }`, `dto *`, `service *`, `pagination *` | Lines 5–18, 311–313 | Supported by NHipster 4.2.0; **rejected** by CRUDForge 1.0.3 (`Unrecognized declaration`). | Keep in master `Bloom.jdl`; omit directives in CRUDForge `.jdl` inputs. |
| `Entity{owner(login) required} to User with builtInEntity` | Lines 262–308 | Supported by NHipster 4.2.0; **rejected** by CRUDForge 1.0.3 (`relationship-syntax`). Also `owner` must never be client-writable. | Keep in master `Bloom.jdl`; omit `owner` relationship in CRUDForge `.jdl` inputs (derived server-side from JWT). |
| `TextBlob` for `tags` / `emotionTags` | Lines 144, 152 | NHipster generates `text` column. | Adapt to `jsonb` (PostgreSQL) / `simple-json` (SQLite parity) during Wave 5 integration. |
| `BigDecimal` (`HealthMetricLog`, `Finance*`) | Lines 200, 218, 223, 232–233 | NHipster maps to `decimal`/`number`. | Enforce explicit `numeric(12,2)` (finance) and `numeric(10,2)` (health) in TypeORM migrations. |

---

## 2. NHipster 4.2.0 Empirical Findings (Isolated `LifeArea` Generation)

Running `nhipster jdl life-area.jdl --skip-install --skip-git --skip-client --force` in `/tmp/bloom-nhipster-poc` produced 6 entity files (`entity`, `dto`, `mapper`, `service`, `controller`, `module`, `e2e-spec`) and revealed **6 mandatory manual adaptations** before merging any generated entity into Bloom:

1. **No TypeORM migration generated:** NHipster relies on `CreateTables` (`synchronize()`). Every entity requires an explicit reversible migration (`up` & `down`) with PostgreSQL partial indexes.
2. **No user-level ownership enforcement (Critical):** Generated `LifeAreaController` and `LifeAreaService` allow any `ROLE_USER` to read/modify/delete any other user's records, and generated `LifeAreaDTO` exposes `owner?: UserDTO` as client-writable. Must replace with `AuditableOwnedEntity`, `@AuthUser()`, `requireAuthenticatedUserId`, and `assertOwnedOrNotFound` (`404` on foreign records).
3. **No soft deletion or optimistic locking:** Generated entity extends legacy `BaseEntity` and calls hard `repository.delete(id)`. Must extend `AuditableOwnedEntity` (`version`, `deletedAt`) and use `softDelete()`.
4. **Raw array pagination + unvalidated sort:** Must switch to ADR-002 `PaginatedResponseDto` and `parseSortParam()` allow-list.
5. **Controller bugs in NHipster template:** Generated `PUT` handlers call `HeaderUtil.addEntityCreatedHeaders()` (HTTP `201` instead of `200`), omit `PATCH /:id`, and omit `@ApiQuery` / `isArray: true` / `ErrorResponseDto` Swagger metadata.
6. **Incomplete DTO validators:** Generated DTO lacks `@IsOptional()`, `@IsString()`, `@IsInt()`, `@IsBoolean()`, and `@Matches()` needed for Stage 0's strict `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.

---

## 3. CRUDForge 1.0.3 Empirical Findings (Isolated `LifeArea` Generation)

Running `crudforge generate life-area.crudforge.jdl /tmp/bloom-crudforge-poc/out --mode entity-only --yes` succeeded in `0.06s` (35 files written):
- **Numeric PKs (`id?: number`):** 100% compatible with Bloom's approved ADR-001 (`AuditableOwnedEntity.id: number`).
- **Endpoint URL:** Configure `api.baseUrl: /api` and `api.microservice: ""` in `crudforge.config.yml` so `resourceUrl` resolves to `/api/life-areas` (without config, CRUDForge prepends `/services/<filename>`).
- **CRUD verbs:** `POST /api/life-areas`, `PUT /api/life-areas/:id` (echoes `id` in body — supported by `ReplaceLifeAreaDto`), `GET /api/life-areas/:id`, `GET /api/life-areas`, `DELETE /api/life-areas/:id`.
- **Pagination adapter required (ADR-002):** `LifeAreaService.query()` expects `HttpResponse<ILifeArea[]>` + `X-Total-Count` header; a thin Angular `HttpInterceptor` will unwrap Bloom's `{ data, meta: { total } }` JSON envelope into `body = data` and `X-Total-Count = String(meta.total)`.
- **Auth & Access Policy:** Run CRUDForge with `auth.provider: none` and wire Bloom's JWT `HttpInterceptor` (`POST /api/authenticate` → `{ id_token }`). Every authenticated user (`ROLE_USER` or `ROLE_ADMIN`) may manage **only their own** `LifeArea` records (`owner_id = currentUser.id`); `RolesGuard` is retained at the controller level for future role-restricted actions.
- **Reusable Automation Tooling (`backend/jdl/scripts/`):** `extract-jdl.mjs`, `validate-jdl.mjs`, `jdl-utils.mjs`, and `jdl-utils.test.mjs` provide deterministic entity extraction, enum & transitive required-relationship preservation, unsupported-syntax diagnostics, controlled pluralization, overwrite protection, and a CRUDForge pagination-envelope/version adapter contract fixture.
