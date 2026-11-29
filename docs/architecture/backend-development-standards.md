# Bloom — Backend Development Standards

- **Project:** Bloom (`MS-Official/Bloom`)
- **Scope:** Mandatory coding, data modeling, API, and migration standards for all new NestJS business modules.
- **Stack:** NestJS 12, TypeScript 5.9, TypeORM 1.1, PostgreSQL 18, `class-validator`, `class-transformer`, `@nestjs/swagger`.

---

## 1. Naming Conventions

| Artifact | Convention | Example |
| --- | --- | --- |
| Module folder | `kebab-case` (plural domain name) | `src/modules/orders/` |
| NestJS Module / Controller / Service | `PascalCase` + suffix | `OrdersModule`, `OrdersController`, `OrdersService` |
| Entity class | Singular `PascalCase` | `Order`, `OrderItem` |
| PostgreSQL table name | Plural `snake_case` (no `jhi_` prefix for new tables) | `orders`, `order_items` |
| PostgreSQL column name | `snake_case` (`name: 'owner_id'`) | `created_at`, `owner_id`, `total_amount` |
| TypeScript entity/DTO properties | `camelCase` | `createdAt`, `ownerId`, `totalAmount` |
| DTO classes | `<Action><Entity>Dto` / `<Entity>ResponseDto` | `CreateOrderDto`, `UpdateOrderDto`, `OrderResponseDto`, `OrderQueryDto` |
| Route paths | Plural `kebab-case` under `/api/` | `/api/orders`, `/api/order-items` |
| Migration files | `<timestamp>-<PascalCaseAction>.ts` | `1796000000000-CreateOrdersTable.ts` |

> **Note:** Existing JHipster tables (`jhi_user`, `jhi_authority`, `jhi_user_authorities_jhi_authority`) remain untouched to preserve compatibility and existing data.

---

## 2. Primary Keys

- **Existing Core (`User`, `Authority`):** Retain `User.id` (`SERIAL` integer) and `Authority.name` (`varchar`) without modification.
- **New Business Entities (Approved ADR-001):** Use numeric auto-increment primary keys (`@PrimaryGeneratedColumn('increment') id: number;` — PostgreSQL `SERIAL`) inherited from `AuditableOwnedEntity` (`backend/server/src/common/entities/auditable-owned.entity.ts`) for 100% native CRUDForge `1.0.3` compatibility.
- Never expose composite keys as REST path identifiers; use a single surrogate PK (`id`) with a `UNIQUE` constraint on natural composite keys.

---

## 3. Entity Relationships

- Always declare explicit `@JoinColumn({ name: '<relation>_id' })` on the owning side of `@ManyToOne` and `@OneToOne`.
- Always expose the scalar foreign key column alongside the relation (e.g., `@Column({ name: 'owner_id' }) ownerId: number;`) to enable fast ownership checks and filtering without unnecessary `JOIN`s.
- Always add `@Index()` on every foreign key column (PostgreSQL does not auto-index FK columns).
- Avoid `eager: true` on relations; load relations explicitly in services using `relations` or `QueryBuilder` to prevent N+1 queries and over-fetching.
- Define explicit `onDelete` behavior (`CASCADE`, `SET NULL`, or `RESTRICT`) on every FK constraint.
- For `@ManyToMany` with extra attributes (timestamps, quantities, roles), model an explicit join entity instead of `@JoinTable()`.

---

## 4. Audit Fields, Soft Deletion & Base Entity

All new user-owned business entities MUST extend `AuditableOwnedEntity` (`backend/server/src/common/entities/auditable-owned.entity.ts`), which provides:
- `id: number` (`SERIAL` PK — ADR-001)
- `ownerId: number` (indexed `integer`, FK → `jhi_user(id)`)
- `version: number` (`@VersionColumn({ default: 1 })`, PostgreSQL signed 32-bit `integer`)
- `createdBy`, `createdDate`, `lastModifiedBy`, `lastModifiedDate`
- `deletedAt?: Date | null` (`@DeleteDateColumn`, ADR-004 soft deletion where applicable)

- Populate `createdBy` and `lastModifiedBy` automatically in the service layer from `currentUser.login` (never trust client-supplied audit fields).

---

## 5. User-Level Data Ownership, Cross-User Relations & Concurrency

To prevent Broken Object Level Authorization (BOLA / IDOR) and lost updates:
- **Server-Derived Ownership:** Always derive `ownerId` from `@AuthUser()` (`requireAuthenticatedUserId(actor)` in `src/common/security/ownership.util.ts`); reject client-supplied `ownerId` with `400 Bad Request` (`forbidNonWhitelisted: true`).
- **Cross-User Resource Isolation:** Scope every query and mutation by `owner_id = :ownerId` and `deleted_at IS NULL`. Missing, foreign-owned, or soft-deleted records MUST return `404 Not Found` (never `403` or `409`) to prevent record-existence enumeration.
- **Relationship Ownership Validation:** Whenever an entity references another user-owned entity (e.g. `UserProfile.defaultLifeAreaId`, `Task.goalId`, `Milestone.goalId`), verify that the referenced record exists, belongs to `ownerId`, and is not soft-deleted before persisting.
- **Shared Bounded Optimistic Concurrency (`src/common/validation/version.util.ts`):**
  - Bounds: `MIN_ENTITY_VERSION = 1`, `MAX_ENTITY_VERSION = 2147483647` (PostgreSQL `int4`).
  - Every existing-record mutation (`PUT`, `PATCH`, domain actions like `POST /:id/archive`, and `DELETE ?version=N`) MUST require a valid `version` within `[1, 2147483647]` in both DTOs (`@IsDefined()`, `@IsInt()`, `@Min(MIN_ENTITY_VERSION)`, `@Max(MAX_ENTITY_VERSION)`) and services (`assertValidEntityVersion`). Invalid/missing/unsafe versions return structured `400 Bad Request`.
- **Atomic Conditional Writes & Response Isolation:**
  - Execute a single atomic `UPDATE ... WHERE id = :id AND owner_id = :ownerId AND deleted_at IS NULL AND version = :expectedVersion AND version < 2147483647` incrementing `version = "version" + 1`.
  - On PostgreSQL, use `UPDATE ... RETURNING <allow-listed columns>` with zero post-update `SELECT` so concurrent later writes or deletes can never leak into an earlier response. On SQLite tests, wrap `UPDATE` + read inside a single write transaction.
  - On `affected === 0`: inspect the live owned row — throw `404 NotFoundException` if missing/foreign/deleted, `409 ConflictException` (`Version exhausted...`) if `liveOwned.version >= 2147483647 && expectedVersion === liveOwned.version`, or `409 ConflictException` (`Version conflict...`) if stale.
- **Controller Guards:** Apply `@UseGuards(AuthGuard, RolesGuard)` and `@ApiBearerAuth()` at the controller class level by default.

---

## 6. DTOs, Validation & Mapping

- **Strict DTO Separation:** Never reuse a single DTO for create, update, and response, and never return TypeORM entities directly from controllers.
  - `Create<Entity>Dto`: Only client-writable creation fields.
  - `Update<Entity>Dto`: `PartialType(Create<Entity>Dto)` (from `@nestjs/swagger`) for `PATCH`, or explicit full payload for `PUT`.
  - `<Entity>ResponseDto`: Explicit read-only contract including `id`, domain fields, relation IDs/summaries, and audit fields.
  - `<Entity>QueryDto`: Extends `PageQueryDto` with explicit, validated filter fields.
- **Validation Rules:**
  - Decorate every input property with `class-validator` decorators (`@IsString()`, `@IsUUID()`, `@IsInt()`, `@Min()`, `@MaxLength()`, `@IsEnum()`, `@IsOptional()`, `@IsISO8601()`).
  - Use `@Type(() => Number)` / `@Type(() => Boolean)` from `class-transformer` on query DTOs.
  - Enable `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` for all new modules (or globally once approved).
- **Mapping:** Use explicit static mapper methods (`toResponseDto(entity)`) rather than `Object.assign()` so sensitive/internal columns can never leak accidentally.

---

## 7. CRUD Operations & Custom Business APIs

- **Standard CRUD Operations** (per resource `/api/<resources>`):
  - `GET /api/<resources>` — Paginated list with allow-listed filtering & sorting.
  - `GET /api/<resources>/:id` — Fetch single record by `id`.
  - `POST /api/<resources>` — Create record (returns `201 Created` + created DTO).
  - `PUT /api/<resources>/:id` — Full replacement update (returns `200 OK` + updated DTO).
  - `PATCH /api/<resources>/:id` — Partial update (returns `200 OK` + updated DTO).
  - `DELETE /api/<resources>/:id` — Delete/soft-delete record (returns `204 No Content`).
- **Custom Business APIs (Non-CRUD Actions):**
  - Place action endpoints as explicit sub-resources using `POST`: e.g., `POST /api/orders/:id/submit`, `POST /api/orders/:id/cancel`.
  - Keep custom actions idempotent where feasible, document request/response DTOs explicitly in Swagger, and tag them cleanly (e.g., `@ApiTags('orders')`) so CRUDForge can distinguish standard CRUD routes from custom actions.

---

## 8. Pagination, Filtering & Sorting

- **Query Parameters:**
  - `page`: zero-based integer (default `0`, `@Min(0)`) — *aligns with existing JHipster `PageRequest`*.
  - `size`: integer (default `20`, `@Min(1)`, `@Max(100)` — hard cap prevents resource exhaustion).
  - `sort`: `field,ASC` or `field,DESC` (default `createdDate,DESC` or `id,ASC`).
- **Sort Allow-Listing (Mandatory):** Every service defines an explicit `ALLOWED_SORT_FIELDS: readonly string[]`. Reject invalid sort fields with `400 Bad Request` instead of passing raw user strings to TypeORM.
- **Filtering:** Use explicit typed query parameters (e.g., `?status=ACTIVE&search=term&createdFrom=...`) validated in `<Entity>QueryDto`, applied via parameterized TypeORM `QueryBuilder` conditions (never string-interpolated SQL).

---

## 9. Error Responses

Standardize all HTTP errors via a global `HttpExceptionFilter` (consistent JSON shape):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "details": [
    { "field": "email", "constraints": ["email must be an email"] }
  ],
  "path": "/api/orders",
  "timestamp": "2026-11-28T07:45:00.000Z"
}
```

- Never return stack traces, SQL queries, or internal PostgreSQL error codes to clients in `prod`.
- Map PostgreSQL unique constraint violations (`23505`) to `409 Conflict` and foreign key violations (`23503`) to `400 Bad Request` / `409 Conflict`.

---

## 10. Database Migrations

- **No `synchronize()` in new migrations:** Every schema change MUST use explicit TypeORM `QueryRunner` SQL or `Table` API calls.
- **Reversibility:** Every migration MUST implement both `up()` and `down()`.
- **Naming & Atomicity:** One logical change per migration file; default `migrationsTransactionMode: 'each'` runs every new migration inside its own transaction.
- **Verification:** Before merging any migration PR, run `npm run typeorm:migration:run` against a clean PostgreSQL database and verify schema + rollback.

---

## 11. Swagger / OpenAPI Annotations

Every controller and DTO MUST be fully annotated so `/api/v2/api-docs-json` is 100% machine-readable for CRUDForge:
- Controller: `@ApiTags('<resource>')`, `@ApiBearerAuth()`.
- Every route: `@ApiOperation({ operationId: '<resource>_<action>', summary: '...' })`, explicit `@ApiParam`, `@ApiQuery`, `@ApiBody`, and `@ApiResponse` for `200`/`201`/`204` AND `400`, `401`, `403`, `404`, `409`.
- Array/paginated responses: ALWAYS specify `isArray: true` (for raw arrays) or a concrete `Paginated<Entity>ResponseDto` class (for enveloped responses).
- Every DTO property: `@ApiProperty` or `@ApiPropertyOptional` with `type`, `description`, `example`, `enum`, `format` (`uuid`, `date-time`, `email`), `minLength`/`maxLength`, `minimum`/`maximum`.
