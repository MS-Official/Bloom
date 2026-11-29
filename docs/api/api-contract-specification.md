# Bloom — API Contract Specification (OpenAPI 3.0)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Contract Standard:** OpenAPI `3.0.0` generated from NestJS `@nestjs/swagger` (`12.0.2`), exported via `npm run openapi:export` → `docs/api/openapi.json` (planned in M0).
- **Companion Schema for CRUDForge:** JDL/GDL definitions in `docs/schemas/*.jdl` kept in parity with OpenAPI DTOs.

---

## 1. Standard Request & Response Envelopes

### 1.1 Authentication Header
```http
Authorization: Bearer <jwt_id_token>
Content-Type: application/json
Accept: application/json
```

### 1.2 Standard Pagination Contract (ADR-002)
- **Query Params:** `?page=0&size=20&sort=createdDate,DESC` (`page >= 0`, `1 <= size <= 100`, allow-listed `sort` field).
- **Response Contract (Approved JSON Envelope + Angular Adapter):**
  ```json
  {
    "data": [ /* T[] */ ],
    "meta": { "page": 0, "size": 20, "total": 42, "totalPages": 3 }
  }
  ```
  CRUDForge `1.0.3` Angular clients adapt this envelope via an `HttpInterceptor` that maps `body = response.data` and sets `X-Total-Count: String(response.meta.total)`.

### 1.3 Standard Error Contract (`ErrorResponseDto` — ADR-003)
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "details": [
    { "field": "name", "constraints": ["name should not be empty"] }
  ],
  "path": "/api/life-areas",
  "timestamp": "2026-11-28T07:45:00.000Z"
}
```

### 1.4 Mandatory Optimistic Concurrency & Response Isolation Contract
- Every business `ResponseDto` includes `version: number` (PostgreSQL signed 32-bit `integer`, range `1`..`2147483647`).
- **Mandatory expected `version` on all existing-record mutations:**
  - `PUT /api/life-areas/:id` — required in request body (`ReplaceLifeAreaDto.version`).
  - `PATCH /api/life-areas/:id` — required in request body (`UpdateLifeAreaDto.version`).
  - `POST /api/life-areas/:id/archive` — required in request body (`ArchiveLifeAreaDto.version`).
  - `DELETE /api/life-areas/:id?version=<N>` — required in query string (`DeleteLifeAreaQueryDto.version`).
- **Accepted range & validation (`400 Bad Request`):** `version` must be a safe integer in `[1, 2147483647]`. Missing, `null`, `0`, negative, fractional, non-numeric, `> 2147483647`, or unsafe JavaScript integer values are rejected before SQL execution with structured `ErrorResponseDto` (`statusCode: 400`).
- **Stale version (`409 Conflict`):** When an existing, owned, non-deleted record has a different current version, the atomic conditional `UPDATE` matches 0 rows and returns structured `ErrorResponseDto` (no full entity payload is embedded):
  ```json
  {
    "statusCode": 409,
    "error": "Conflict",
    "message": "Version conflict: expected 1, current is 2",
    "path": "/api/life-areas/1",
    "timestamp": "2026-11-28T07:45:00.000Z"
  }
  ```
- **Maximum stored version exhaustion (`409 Conflict`):** Every successful state mutation increments `version` atomically by `1`. The SQL `UPDATE` predicate enforces `version < 2147483647`. If an existing owned record is already at `2147483647`, mutations supplying `version = 2147483647` leave the row unchanged and return structured `409 Conflict` (`"Version exhausted: record has reached maximum version 2147483647 and cannot be incremented further"`) rather than exposing PostgreSQL overflow error `22003`.
- **Ownership & soft-delete isolation (`404 Not Found`):** Missing, foreign-owned, or soft-deleted records always return `404 Not Found` (`ErrorResponseDto`) without disclosing their existence or version.
- **Mutation response isolation:** On PostgreSQL, `PUT`, `PATCH`, and `POST /:id/archive` execute a single atomic `UPDATE ... RETURNING` (zero post-update `SELECT`), guaranteeing every successful response contains strictly its own committed payload and incremented version even under concurrent later writes or deletes.

---

## 2. Reference Resource Contract Example: `LifeArea` (Wave 1 Reference Entity)

### `CreateLifeAreaDto` (`POST /api/life-areas`)
```json
{
  "name": "Health & Rest",
  "description": "Sleep, gentle movement, and energy care",
  "colorHex": "#10B981",
  "icon": "leaf",
  "sortOrder": 1,
  "isArchived": false
}
```

### `ReplaceLifeAreaDto` (`PUT /api/life-areas/:id`)
```json
{
  "id": 1,
  "name": "Health & Rest",
  "description": "Sleep, gentle movement, and energy care",
  "colorHex": "#10B981",
  "icon": "leaf",
  "sortOrder": 1,
  "isArchived": false,
  "version": 1
}
```

### `LifeAreaResponseDto` (`200 OK` / `201 Created`)
```json
{
  "id": 1,
  "name": "Health & Rest",
  "description": "Sleep, gentle movement, and energy care",
  "colorHex": "#10B981",
  "icon": "leaf",
  "sortOrder": 1,
  "isArchived": false,
  "version": 1,
  "createdBy": "admin",
  "createdDate": "2026-11-28T07:45:00.000Z",
  "lastModifiedBy": "admin",
  "lastModifiedDate": "2026-11-28T07:45:00.000Z"
}
```

### 2.2 Singleton Resource Contract: `UserProfile` (Wave 2)
- **Routes:** `GET /api/profile`, `PUT /api/profile`, `PATCH /api/profile` (strictly singleton; no collection, arbitrary ID lookup, public create, or public delete routes; `Cache-Control: no-store, no-cache, must-revalidate, private`).
- **Lazy Provisioning (D-1):** First `GET /api/profile` atomically provisions defaults (`timezone: "UTC"`, `locale: "en"`, `weekStartsOn: "MONDAY"`, `themePreference: "SYSTEM"`, `gentleModeEnabled: true`, `notificationsEnabled: true`, `quietHoursStart: "22:00"`, `quietHoursEnd: "07:00"`, `displayName: null`, `bio: null`, `defaultLifeAreaId: null`, `version: 1`) via `UNIQUE (owner_id)` + `ON CONFLICT DO NOTHING`. `PUT`/`PATCH` before initialization return `404`.
- **Quiet Hours (D-4):** Strict 24-hour `HH:mm` values; both set (non-identical, overnight ranges allowed) or both `null`; validated on the complete merged state during `PATCH`.
- **`defaultLifeAreaId` Lifecycle (D-2):** Must reference an owned, active (non-archived, non-deleted) `LifeArea` when selected (otherwise uniform `400`). Subsequent `LifeArea` archival preserves the preference (consumers check active `LifeArea` status); subsequent soft deletion clears `defaultLifeAreaId` to `null` transactionally and increments `UserProfile.version` once (rolling back with `409` if profile is at `2147483647`).
- **Empty `PATCH` (`{ "version": N }`):** Validates the current merged state and atomically increments `version` by 1.

---

## 3. Contract Governance Rules

1. **No Breaking Changes on Published Routes:** Adding optional fields is non-breaking; removing/renaming fields or tightening required constraints requires explicit version planning.
2. **DTO Strictness:** `ownerId`, `deletedAt`, and audit columns are **never** writable by clients; `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` rejects unexpected properties with `400 Bad Request`.
3. **CORS Headers:** `exposedHeaders: ['X-Total-Count', 'Link', 'Authorization']` must be enabled so browser/Capacitor clients can inspect pagination and auth headers.
