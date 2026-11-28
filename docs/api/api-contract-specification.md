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

### 1.2 Standard Pagination Contract
- **Query Params:** `?page=0&size=20&sort=createdDate,DESC` (`page >= 0`, `1 <= size <= 100`, allow-listed `sort` field).
- **Response Contract (pending ADR-002 finalization):**
  - *Option A (CRUDForge `1.0.3` native):* Raw JSON array `T[]` + HTTP headers `X-Total-Count: <total>` and `Link: <...>; rel="next"`.
  - *Option B (JSON Envelope + Angular adapter):*
    ```json
    {
      "data": [ /* T[] */ ],
      "meta": { "page": 0, "size": 20, "total": 42, "totalPages": 3 }
    }
    ```

### 1.3 Standard Error Contract (`ErrorResponseDto` — AD-3)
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

### 1.4 Optimistic Concurrency Contract (Write Responses & Updates)
- Every business `ResponseDto` includes `version: number` (integer `>= 1`).
- Optional `version` field on `PUT`/`PATCH` payloads (and required on `POST /api/sync/push`) returns `409 Conflict` with current server state if `clientVersion < serverVersion`.

---

## 2. Reference Resource Contract Example: `LifeArea` (Spike Entity)

### `CreateLifeAreaDto` (`POST /api/life-areas`, `PUT /api/life-areas/:id`)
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

### `LifeAreaResponseDto` (`200 OK` / `201 Created`)
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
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

---

## 3. Contract Governance Rules

1. **No Breaking Changes on Published Routes:** Adding optional fields is non-breaking; removing/renaming fields or tightening required constraints requires explicit version planning.
2. **DTO Strictness:** `ownerId`, `deletedAt`, and audit columns are **never** writable by clients; `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` rejects unexpected properties with `400 Bad Request`.
3. **CORS Headers:** `exposedHeaders: ['X-Total-Count', 'Link', 'Authorization']` must be enabled so browser/Capacitor clients can inspect pagination and auth headers.
