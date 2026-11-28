# Bloom — CRUDForge Frontend Generation Compatibility Analysis

- **Project:** Bloom (`MS-Official/Bloom`)
- **Purpose:** Define OpenAPI/REST contract requirements for future CRUDForge frontend generation, identify incompatibilities in the existing JHipster-generated NestJS APIs, and list assumptions requiring verification before business module implementation.
- **Constraint:** Do not assume unsupported CRUDForge capabilities; all unverified generator behaviors are explicitly flagged for Product Owner / CRUDForge verification.

---

## 1. OpenAPI / Swagger Contract Requirements for Code Generators

Regardless of the exact CRUDForge version or target frontend framework, schema-driven frontend generators rely on a complete, valid **OpenAPI 3.0.x** specification (`/api/v2/api-docs-json` or an exported `openapi.json` file):

1. **Deterministic Operation IDs:** Every route should have a stable, unique `operationId` (e.g., `orders_findAll`, `orders_findOne`, `orders_create`, `orders_update`, `orders_delete`) and a consistent resource `@ApiTags()` grouping.
2. **Accurate Response Schemas:**
   - Collection endpoints MUST declare an array schema (`isArray: true`) or a concrete typed pagination wrapper DTO (`Paginated<Entity>ResponseDto`) — never a bare singular DTO.
   - Single-item endpoints (`GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id`) MUST declare their exact response DTO class.
   - Auth endpoints (`POST /api/authenticate`) MUST declare a typed response DTO (`AuthTokenResponseDto { id_token: string }`) instead of untyped `any`.
3. **Explicit Parameter & Query Schemas:**
   - All path params (`@ApiParam`) and query params (`@ApiQuery` or typed `@Query() query: EntityQueryDto`) for pagination, sorting, and filtering MUST appear in OpenAPI `parameters`.
   - Enum fields MUST use `@ApiProperty({ enum: MyEnum, enumName: 'MyEnum' })` so generators produce dropdowns/selects and shared enum types.
   - Date/time, email, and UUID fields MUST declare `format` (`date-time`, `date`, `email`, `uuid`) and length/min/max bounds so form validators are generated accurately.
4. **Separate Create / Update / Read DTOs:** Prevents read-only fields (`id`, `createdBy`, `createdDate`, `lastModifiedBy`, `lastModifiedDate`) from appearing as editable form inputs, and prevents write-only fields (`password`) from appearing in table columns.
5. **Security Scheme Metadata:** Global `bearer` JWT security scheme (`.addBearerAuth()` in `swagger.ts`) applied to every protected route via `@ApiBearerAuth()`, and omitted on public routes (`/api/authenticate`, `/api/register`).
6. **CORS Exposure of Custom Headers:** If header-based pagination (`X-Total-Count`, `Link`) or alert headers (`X-bloomApp-alert`) are used by the browser client, `exposedHeaders` MUST be explicitly configured in NestJS CORS options (`main.ts`) — browsers block JS access to non-safelisted response headers otherwise.

---

## 2. Incompatibilities in the Existing Generated NestJS APIs

Inspecting `backend/server/src/web/rest/*.ts`, `swagger.ts`, and `header-util.ts` reveals concrete incompatibilities that will break or degrade automated frontend generation:

| # | Existing Location | Observed Issue | Impact on CRUDForge / OpenAPI Generation | Recommended Remediation |
| --- | --- | --- | --- | --- |
| **CF-1** | `user.controller.ts:39-44`, `public.user.controller.ts:21-26` | `@ApiResponse({ type: UserDTO })` omits `isArray: true`; `page`, `size`, `sort` are read from `req.query` without `@ApiQuery` | OpenAPI claims `GET /api/admin/users` and `GET /api/users` return a single `UserDTO` object with no query parameters | Add `isArray: true` and `@ApiQuery` decorators (or typed Query DTO) on existing endpoints; use explicit `PaginatedResponseDto` or documented headers on new modules |
| **CF-2** | `header-util.ts:44,50` | `HeaderUtil.addPaginationHeaders` compares `pageNumber < page.total - 1` using total **items** instead of total **pages** (`Math.ceil(total / size)`) | Broken `Link` headers (`next`/`last` page numbers are wrong whenever `size > 1`) | Fix `totalPages = Math.max(1, Math.ceil(page.total / pageSize))` |
| **CF-3** | `main.ts:17-37` | CORS config does not specify `exposedHeaders: ['X-Total-Count', 'Link', 'Authorization']` | Browser-based frontends cannot read `X-Total-Count` or `Link` cross-origin | Add `exposedHeaders` to CORS options in `main.ts` |
| **CF-4** | `user.jwt.controller.ts:20-23`, `account.controller.ts:75-79` | Missing response DTO `type` on `POST /api/authenticate` (`{ id_token }`) and `GET /api/account` (`UserDTO`) | Generators emit `any` / `unknown` for login and current-user responses | Add `JwtTokenResponseDto` and `type: UserDTO` to `@ApiResponse` |
| **CF-5** | `user.dto.ts` + `base.dto.ts` | Single `UserDTO` reused for create, update, and response; `BaseDTO` audit fields lack `@ApiProperty`; `UserDTO.password` is `@Exclude()`d on output but `@ApiProperty()`-required on input | Generators may show `createdBy`/`id` on create forms or omit `password` / break typing | Use dedicated `Create*Dto`, `Update*Dto`, `*ResponseDto` for all new business modules |
| **CF-6** | `user.controller.ts:71,97,113` | `UserController` uses `:login` (string) as path identifier, has dual `@Put(['/', '/:login'])` with silent upsert, and lacks `PATCH` | Non-standard compared to `GET/PUT/PATCH/DELETE /:id` CRUD conventions | Keep existing `/api/admin/users` untouched for JHipster compatibility; enforce standard `/:id` + `PATCH`/`PUT` on all new business modules |
| **CF-7** | `main.ts:21` | `ValidationPipe` discards field-level errors and returns `'Validation error'` | Generated forms cannot map server validation errors to specific form inputs | Return structured field-level error details via `ValidationPipe` + global `HttpExceptionFilter` |
| **CF-8** | `account.controller.ts:45,115,128` | `/api/activate`, `/api/account/reset-password/init`, `/api/account/reset-password/finish` are exposed in Swagger but throw HTTP 500 | Generators will scaffold broken UI buttons/forms for unimplemented endpoints | Hide with `@ApiExcludeEndpoint()` until implemented, or implement in a dedicated Auth hardening issue |
| **CF-9** | `swagger.ts` | Swagger JSON is only served at runtime (`/api/v2/api-docs-json`); no CLI export script | CRUDForge CI/local generation requires booting the server + PostgreSQL | Add a standalone `npm run openapi:export` script generating `docs/api/openapi.json` |

---

## 3. Unverified CRUDForge Capabilities (Must Confirm Before Phase 4)

Because CRUDForge's exact specification/version is external to this repository, **do not assume** the following capabilities — the Product Owner / team must verify them against the target CRUDForge tool before generating business modules:

| # | Question to Verify Against CRUDForge | Impact on Backend Design |
| --- | --- | --- |
| **VQ-1** | **Pagination format:** Does CRUDForge expect a JSON envelope (`{ data, meta: { page, size, total, totalPages } }`) or header-based pagination (`X-Total-Count` + `Link`), or is it configurable? | Determines response DTO structure for all `GET /api/<resources>` endpoints (AD-2). |
| **VQ-2** | **Page indexing:** Does CRUDForge default to `0`-based (`page=0`) or `1`-based (`page=1`) pagination? | Determines `PageQueryDto` default and offset calculation. |
| **VQ-3** | **Primary key type:** Does CRUDForge natively support `uuid` (`string`, `format: uuid`) primary keys in routes and foreign key pickers, or does it assume numeric `id`? | Determines PK strategy for new entities (AD-1). |
| **VQ-4** | **Update HTTP verb:** Does CRUDForge generate `PATCH /:id` (partial update), `PUT /:id` (full update), or both? | Supporting both `PUT /:id` and `PATCH /:id` on new modules ensures compatibility either way. |
| **VQ-5** | **Filtering & sorting syntax:** Does CRUDForge use flat query params (`?status=ACTIVE&sort=createdDate,DESC`), bracket operators (`?filter[status]=ACTIVE`), or JHipster criteria (`?status.equals=ACTIVE`)? | Determines `<Entity>QueryDto` naming and query parser in `src/common/`. |
| **VQ-6** | **Relation representation in forms & tables:** Does CRUDForge expect nested summary objects (`category: { id, name }`) in responses and scalar IDs (`categoryId`) in create/update payloads? | Determines `<Entity>ResponseDto` vs. `Create<Entity>Dto` shapes. |
| **VQ-7** | **Auth login contract:** Can CRUDForge be configured for `POST /api/authenticate` returning `{ id_token }` + `GET /api/account`, or does it expect a different token field name (e.g., `access_token`)? | Determines whether an alias or adapter is needed without breaking existing auth. |
| **VQ-8** | **OpenAPI version & extensions:** Does CRUDForge consume OpenAPI `3.0.0` JSON directly (from `@nestjs/swagger` `12.0.2`), and does it read any vendor extensions (`x-*`)? | Determines `swagger.ts` configuration and export pipeline. |

---

## 4. Compatibility Strategy

- **Keep existing JHipster auth/user routes backward-compatible** so existing tests and tools continue working.
- **Apply clean, OpenAPI-complete conventions** to all new business modules under `src/modules/`.
- **Run an early spike** (1 single reference entity after PO approves requirements + DB design) through CRUDForge to validate VQ-1 through VQ-8 before scaling to remaining business modules.
