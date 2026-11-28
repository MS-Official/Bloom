# Bloom — API Design Standards

- **Project:** Bloom (`MS-Official/Bloom`)
- **Base Prefix:** `/api` (health/info at `/management/info`, Swagger UI at `/api/v2/api-docs`, OpenAPI JSON at `/api/v2/api-docs-json`)
- **Format:** `application/json` (UTF-8), `camelCase` JSON property names, ISO-8601 UTC timestamps (`2026-11-28T07:45:00.000Z`).

---

## 1. URL & Resource Design

- Use **plural `kebab-case` nouns** for resource collections:
  - Standard resources: `/api/<resources>` (e.g., `/api/products`, `/api/order-items`)
  - Admin-only resources: `/api/admin/<resources>` (matches existing `/api/admin/users`)
  - Sub-resource collections (when strictly scoped to a parent): `/api/<parents>/:parentId/<children>`
  - Non-CRUD domain actions: `POST /api/<resources>/:id/<verb>` (e.g., `POST /api/orders/:id/approve`)
- Never put verbs in standard CRUD resource paths (no `/api/getOrders` or `/api/createOrder`).
- **API Versioning *(PO decision if needed)*:** Current routes are unversioned under `/api/`. Maintain `/api/` for v1 to stay consistent with existing `/api/authenticate` and `/api/account`; introduce URI versioning (`/api/v2/...`) only if breaking contract changes are ever required post-launch.

---

## 2. Standard HTTP Methods & Status Codes

| Operation | Route | Request Body | Success Status | Response Body |
| --- | --- | --- | --- | --- |
| List (paginated) | `GET /api/<resources>` | — | `200 OK` | Paginated list (see §3) |
| Get by ID | `GET /api/<resources>/:id` | — | `200 OK` | `<Entity>ResponseDto` |
| Create | `POST /api/<resources>` | `Create<Entity>Dto` | `201 Created` | `<Entity>ResponseDto` |
| Full update | `PUT /api/<resources>/:id` | `Create<Entity>Dto` | `200 OK` | `<Entity>ResponseDto` |
| Partial update | `PATCH /api/<resources>/:id` | `Update<Entity>Dto` | `200 OK` | `<Entity>ResponseDto` |
| Delete | `DELETE /api/<resources>/:id` | — | `204 No Content` | *(empty)* |
| Custom action | `POST /api/<resources>/:id/<action>` | `<Action>Dto` (optional) | `200 OK` or `202 Accepted` | Action result DTO |

### Standard Error Status Codes
- `400 Bad Request` — Validation failure, malformed UUID/ID, invalid sort field or query parameter.
- `401 Unauthorized` — Missing, expired, or invalid JWT bearer token.
- `403 Forbidden` — Valid JWT, but user lacks required `@Roles(...)` permission.
- `404 Not Found` — Resource does not exist (or is not owned by the requesting user).
- `409 Conflict` — Unique constraint violation or invalid domain state transition.
- `422 Unprocessable Entity` — Syntactically valid payload that violates a business rule (optional; use `400` or `409` consistently if preferred).
- `429 Too Many Requests` — Rate limit exceeded (once throttling is enabled).
- `500 Internal Server Error` — Unhandled server failure (generic message only; no stack traces in `prod`).

---

## 3. Pagination, Sorting & Filtering Contract

### 3.1 Query Parameters
```text
GET /api/<resources>?page=0&size=20&sort=createdDate,DESC&search=bloom&status=ACTIVE
```
- `page`: Integer `>= 0`, default `0`.
- `size`: Integer `1..100`, default `20`.
- `sort`: `<allowedField>,<ASC|DESC>`, default `createdDate,DESC` (or `id,ASC`). Invalid fields return `400 Bad Request`.
- Resource-specific filters: Explicit typed query fields (e.g., `status`, `ownerId` for admins, `createdFrom`, `createdTo`, `search`).

### 3.2 Recommended Paginated Response Envelope *(pending PO + CRUDForge verification — AD-2 / VQ-1)*
```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Example",
      "createdDate": "2026-11-28T07:45:00.000Z"
    }
  ],
  "meta": {
    "page": 0,
    "size": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
> **Compatibility note:** Existing JHipster endpoints (`/api/users`, `/api/admin/users`) return a raw array + `X-Total-Count` / `Link` headers and will retain that format for backward compatibility. If CRUDForge requires header-based pagination for all resources, `data` can be returned directly with corrected `X-Total-Count` and `Link` headers (and CORS `exposedHeaders`).

---

## 4. Standard Error Response Contract

All error responses from `HttpExceptionFilter` follow one consistent schema (`ErrorResponseDto`):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "details": [
    {
      "field": "title",
      "constraints": ["title must be longer than or equal to 3 characters"]
    }
  ],
  "path": "/api/resources",
  "timestamp": "2026-11-28T07:45:00.000Z"
}
```

- `details` is omitted (or empty) for non-validation errors (`401`, `403`, `404`, `409`, `500`).

---

## 5. Authentication & Security Headers

- **Authentication Header:** `Authorization: Bearer <jwt>`
- **Login Endpoint (existing):** `POST /api/authenticate` with `{ "username": "...", "password": "...", "rememberMe": false }` → `{ "id_token": "<jwt>" }`.
- **Current User Endpoint (existing):** `GET /api/account` → authenticated user's profile and `authorities`.
- **CORS:** Explicitly configured via `CORS_ALLOWED_ORIGINS`; include `exposedHeaders: ['X-Total-Count', 'Link', 'Authorization']`.
- **Response Headers:** `X-Powered-By` disabled; `ETag` disabled; standard security headers (`helmet`) planned in Phase 4 platform foundation.

---

## 6. OpenAPI Documentation Checklist (Per Endpoint)

Before any endpoint PR is merged:
- [ ] Controller has `@ApiTags('<resource>')` and `@ApiBearerAuth()` (if protected).
- [ ] Route has `@ApiOperation({ operationId: '<resource>_<action>', summary: '...' })`.
- [ ] All path/query/body inputs use typed DTOs with `@ApiProperty` / `@ApiPropertyOptional`.
- [ ] Success and error responses (`200`/`201`/`204`, `400`, `401`, `403`, `404`, `409`) have `@ApiResponse` with explicit `type` (and `isArray: true` where applicable).
- [ ] `openapi.json` builds cleanly with zero unresolved `$ref` or `object` fallback schemas.
