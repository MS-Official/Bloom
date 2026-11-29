# Bloom — Wave 2 Implementation Plan: `UserProfile`

- **Repository:** `MS-Official/Bloom`
- **GitHub Issue:** [#16 — Wave 2: Implement UserProfile singleton module](https://github.com/MS-Official/Bloom/issues/16)
- **Proposed Feature Branch:** `feature/user-profile` (based on `development` @ `cf9a705`, targeting `development`)
- **Primary Sources:** `backend/jdl/Bloom.jdl`, `docs/product/functional-requirements.md` (`FR-PROF-01..03`), `docs/database/data-dictionary.md`, `docs/api/api-endpoint-catalogue.md`, Wave 1 reference implementation (`LifeAreasModule`, PR #14)
- **Status:** **Approved for Wave 2 Implementation** — all five product decisions (D-1 through D-5) explicitly approved by the Product Owner.

---

## 1. Entity Fields & Enums (`backend/jdl/Bloom.jdl:25-26, 59-70`)

### Enums (`src/modules/user-profiles/enums/`)
- `WeekStartDay`: `MONDAY`, `SUNDAY`
- `ThemePreference`: `SYSTEM`, `LIGHT`, `DARK`

### Domain Columns (`user_profiles` table, extending `AuditableOwnedEntity`)
| Property | Column | Type | Nullable | Default | Validation |
| --- | --- | --- | :---: | --- | --- |
| `id` *(inherited)* | `id` | `SERIAL` (`integer`) | No | auto | Server-generated PK (ADR-001) |
| `ownerId` *(inherited)* | `owner_id` | `integer` | No | — | Server-derived from JWT; `UNIQUE` FK → `jhi_user(id)` |
| `version` *(inherited)* | `version` | `integer` | No | `1` | Signed `int4` (`1..2147483647`), incremented atomically |
| `displayName` | `display_name` | `varchar(120)` | Yes | `NULL` | `@MaxLength(120)`, trimmed; `null` clears |
| `bio` | `bio` | `varchar(500)` | Yes | `NULL` | `@MaxLength(500)`; `null` clears |
| `timezone` | `timezone` | `varchar(64)` | No | `'UTC'` | Valid IANA timezone (`Intl.DateTimeFormat` check), `@MaxLength(64)` |
| `locale` | `locale` | `varchar(16)` | No | `'en'` | Valid BCP-47 locale tag (e.g. `en`, `en-US`, `fr-CA`), `@MaxLength(16)` |
| `weekStartsOn` | `week_starts_on` | `varchar(16)` | No | `'MONDAY'` | `@IsEnum(WeekStartDay)` |
| `themePreference` | `theme_preference` | `varchar(16)` | No | `'SYSTEM'` | `@IsEnum(ThemePreference)` |
| `gentleModeEnabled` | `gentle_mode_enabled` | `boolean` | No | `true` | `@IsBoolean()` |
| `notificationsEnabled` | `notifications_enabled` | `boolean` | No | `true` | `@IsBoolean()` |
| `quietHoursStart` | `quiet_hours_start` | `varchar(5)` | Yes | `'22:00'` | Regex `^([01]\d|2[0-3]):[0-5]\d$` (`HH:mm`), `null` clears |
| `quietHoursEnd` | `quiet_hours_end` | `varchar(5)` | Yes | `'07:00'` | Regex `^([01]\d|2[0-3]):[0-5]\d$` (`HH:mm`), `null` clears |
| `defaultLifeAreaId` | `default_life_area_id` | `integer` | Yes | `NULL` | Positive integer FK → `life_areas(id)` `ON DELETE SET NULL`; `null` clears |
| `createdBy/Date`, `lastModifiedBy/Date`, `deletedAt` *(inherited)* | audit / tombstone | `varchar(100)` / `timestamp` | — | `now()` / `NULL` | Server-managed; `deletedAt` stays `NULL` for active singleton (used only for full-account erasure / sync tombstone) |

---

## 2–5. Relationships, Singleton Ownership & `defaultLifeArea`

- **One-to-One Owner Relationship (`Bloom.jdl:263`):** `UserProfile{owner(login) required} to User with builtInEntity`. Enforced at the database level via `UNIQUE (owner_id)` (`uq_user_profiles_owner_id`) and FK `owner_id → jhi_user(id) ON DELETE CASCADE`.
- **Singleton Ownership:** Every authenticated user owns **at most one** `UserProfile`. There is no multi-record list or arbitrary `POST` creation endpoint under `/api/profile`; `ownerId` is always derived from `@AuthUser()`.
- **Optional `defaultLifeArea` Relationship (`Bloom.jdl:266`):** `UserProfile{defaultLifeArea(name)} to LifeArea` (`@ManyToOne(() => LifeArea, { nullable: true, onDelete: 'SET NULL' })` + scalar `defaultLifeAreaId: number | null`).

---

## 6. Cross-User Relationship Protection

- Whenever `PUT /api/profile` or `PATCH /api/profile` supplies a non-null `defaultLifeAreaId`:
  1. Query `life_areas` with `WHERE id = :defaultLifeAreaId AND owner_id = :ownerId AND deleted_at IS NULL`.
  2. If no matching active owned `LifeArea` exists (missing, belongs to another user, or soft-deleted), reject the request with structured HTTP `400 Bad Request` (or `404 Not Found` — see Open Decision D-2 below) **without disclosing whether the ID belongs to another user**.
  3. Also validate `isArchived` behavior per Open Decision D-2 (`FR-PROF-03` states "one of their own active `LifeArea` records").

---

## 7. Profile Initialization & Default Values (`FR-PROF-01`)

- **Idempotent Lazy Auto-Provisioning on First Access (`GET /api/profile`):**
  - If the authenticated user does not yet have a `user_profiles` row, insert one atomically using PostgreSQL `INSERT INTO user_profiles (...) VALUES (...) ON CONFLICT (owner_id) DO NOTHING` (and equivalent duplicate-key catch on SQLite), then return the owned row.
  - Defaults match `docs/database/data-dictionary.md`: `timezone = 'UTC'`, `locale = 'en'`, `weekStartsOn = MONDAY`, `themePreference = SYSTEM`, `gentleModeEnabled = true`, `notificationsEnabled = true`, `quietHoursStart = '22:00'`, `quietHoursEnd = '07:00'`, `displayName = null`, `bio = null`, `defaultLifeAreaId = null`, `version = 1`.
  - Guarantees concurrent first-time `GET /api/profile` requests from multiple tabs/devices never race into `500` or duplicate rows.

---

## 8. Database Constraints & Indexes

- Table: `user_profiles`
- Primary key: `id SERIAL PRIMARY KEY`
- Foreign keys:
  - `fk_user_profiles_owner_id`: `owner_id → jhi_user(id) ON DELETE CASCADE`
  - `fk_user_profiles_default_life_area_id`: `default_life_area_id → life_areas(id) ON DELETE SET NULL`
- Indexes & unique constraints:
  - `uq_user_profiles_owner_id`: `UNIQUE ("owner_id")` (enforces 1:1 singleton)
  - `idx_user_profiles_default_life_area_id`: `("default_life_area_id")` (PostgreSQL does not auto-index FK columns)
  - `idx_user_profiles_sync`: `("owner_id", "last_modified_date")` (Level 2 offline sync readiness)

---

## 9–12. REST API Endpoints, DTOs, Bounded Version Validation & Response Isolation

- **Endpoints (`docs/api/api-endpoint-catalogue.md:30`):**
  - `GET /api/profile` (`operationId: profile_get`) — returns authenticated user's singleton `UserProfileResponseDto` (auto-provisions if absent).
  - `PUT /api/profile` (`operationId: profile_replace`) — full replacement of preferences (`ReplaceUserProfileDto`, mandatory `version: 1..2147483647`).
  - `PATCH /api/profile` (`operationId: profile_update`) — partial update of preferences (`UpdateUserProfileDto`, mandatory `version: 1..2147483647`).
  - *No `DELETE /api/profile` endpoint:* Profile deletion is handled only via full-account erasure (`FR-PRIV-02`).
- **DTOs (`src/modules/user-profiles/dto/`):**
  - `ReplaceUserProfileDto`: all required fields (`timezone`, `locale`, `weekStartsOn`, `themePreference`, `gentleModeEnabled`, `notificationsEnabled`, `version`) + optional nullable fields (`displayName`, `bio`, `quietHoursStart`, `quietHoursEnd`, `defaultLifeAreaId`).
  - `UpdateUserProfileDto`: optional fields using `@ValidateIf((_, v) => v !== undefined)` on non-nullable fields (rejecting explicit `null` with `400`) and `@IsOptional()` on nullable fields (preserving `null` clearing), plus **mandatory** `version` (`@IsDefined()`, `@IsInt()`, `@Min(MIN_ENTITY_VERSION)`, `@Max(MAX_ENTITY_VERSION)`).
  - `UserProfileResponseDto`: explicit allow-listed projection (`id`, `displayName`, `bio`, `timezone`, `locale`, `weekStartsOn`, `themePreference`, `gentleModeEnabled`, `notificationsEnabled`, `quietHoursStart`, `quietHoursEnd`, `defaultLifeAreaId`, `version`, `createdBy`, `createdDate`, `lastModifiedBy`, `lastModifiedDate`) — **never** exposes `ownerId` or `deletedAt`.
- **Atomic Update, Overflow Guard & Response Isolation:**
  - Reuses `assertValidEntityVersion` and `MAX_ENTITY_VERSION` (`2147483647`) from `src/common/validation/version.util.ts`.
  - Executes single-statement `UPDATE user_profiles SET ..., version = "version" + 1 WHERE owner_id = :ownerId AND deleted_at IS NULL AND version = :expectedVersion AND version < 2147483647 RETURNING <allow-listed columns>` on PostgreSQL (and transactional fallback on SQLite).
  - Returns `400` on invalid/missing/out-of-range/unsafe version, `409` on stale version or `Version exhausted` at `2147483647`, and `404` if profile is not yet provisioned (on `PUT`/`PATCH` before `GET` — see Open Decision D-1).

---

## 13. Privacy & Security Requirements

- `@UseGuards(AuthGuard, RolesGuard)` and `@ApiBearerAuth()` at controller class level.
- Strict `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` rejects `ownerId`, `id`, `deletedAt`, and audit fields in request payloads.
- `bio` and `displayName` are personal user data — never log request/response bodies containing profile text.
- No admin override endpoint on `/api/profile`; every user accesses strictly their own singleton profile.

---

## 14. Reversible PostgreSQL Migration

- File: `backend/server/src/migrations/<timestamp>-CreateUserProfilesTable.ts`
- `up()`: Creates `user_profiles` table (if not exists), adds `fk_user_profiles_owner_id`, `fk_user_profiles_default_life_area_id`, `uq_user_profiles_owner_id`, `idx_user_profiles_default_life_area_id`, `idx_user_profiles_sync`.
- `down()`: Drops indexes, FKs, and `user_profiles` table cleanly.
- Extend `.github/workflows/backend-ci.yml` (`postgres-migrations` job) to assert `user_profiles` table, FKs, and `uq_user_profiles_owner_id` across `migration:run` → `migration:revert` → `migration:run`.

---

## 15. CRUDForge `1.0.3` Integration Requirements

- `extract-jdl.mjs --entities UserProfile --target crudforge` extracts `UserProfile`, `WeekStartDay`, `ThemePreference`, and emits an explicit `info` diagnostic for omitted optional `defaultLifeArea` (or includes `LifeArea` when extracted together).
- Because `UserProfile` is a **singleton resource** (`/api/profile`) rather than a standard plural collection (`/api/user-profiles`), CRUDForge's generated `UserProfileService` (`find(id)`, `update(payload)`, `query()`) requires a thin Bloom singleton adapter mapping `getProfile()` → `GET /api/profile`, `replaceProfile(dto)` → `PUT /api/profile`, `updateProfile(dto)` → `PATCH /api/profile` (or see Open Decision D-3).
- Verify generated `UserProfile` model + singleton adapter against the live NestJS API in an isolated contract E2E test without modifying the production frontend.

---

## 16–18. Testing Requirements

1. **Unit Tests:** IANA timezone validator, BCP-47 locale validator, `HH:mm` quiet-hours validator, `UserProfileMapper` (`toResponseDto` & `fromRawRow`).
2. **HTTP E2E Tests (`e2e/user-profile.e2e-spec.ts`):**
   - `401` unauthenticated access on `GET`/`PUT`/`PATCH /api/profile`.
   - First-access auto-provisioning with exact defaults and `version: 1`.
   - `PUT` and `PATCH` updates with nullable clearing (`displayName`, `bio`, `quietHoursStart`, `quietHoursEnd`, `defaultLifeAreaId` → `null`) and non-nullable `null` rejection (`400`).
   - Invalid `timezone`, `locale`, `weekStartsOn`, `themePreference`, `quietHoursStart`/`End`, and client-supplied `ownerId` → structured `400`.
   - Valid owned `defaultLifeAreaId` succeeds; foreign/missing/soft-deleted `defaultLifeAreaId` rejected without leaking foreign records.
   - Mandatory bounded `version` (`1..2147483647`) rejection (`400`) and stale version (`409`).
3. **Real PostgreSQL 18.6 E2E Tests (`e2e/user-profile.postgres.e2e-spec.ts`):**
   - Concurrent first-time `GET /api/profile` race (both return `200` with identical `id` and `version: 1`; zero `500` or duplicate rows).
   - Concurrent same-version `PUT`/`PATCH` (`200` + `409`, monotonic version).
   - Interleaved sequential-write `UPDATE ... RETURNING` response isolation (`0` post-update `findOne` calls).
   - Out-of-range/unsafe versions (`2147483648`, `9007199254740992`, invalid strings) → structured `400`.
   - Stored version `2147483647` → structured `409` (`Version exhausted`), row unchanged.
   - `ON DELETE SET NULL` behavior when a referenced `LifeArea` is permanently deleted (and soft-delete behavior check).

---

## 19–20. Branch Strategy & Acceptance Criteria

- **Issue:** [#16](https://github.com/MS-Official/Bloom/issues/16) | **Branch:** `feature/user-profile` → PR targeting `development`.
- **Acceptance Criteria:**
  - All 3 GitHub Actions checks (`Backend validation`, `PostgreSQL migration validation`, `Production dependency audit`) pass on head SHA.
  - Zero OpenAPI drift (`docs/api/openapi.json` updated via `openapi:export`).
  - Independent Codex review recorded with zero unresolved blocking findings before merge to `development`.

---

## 21. Approved Product Decisions (D-1 through D-5)

| ID | Decision Topic | Approved Decision |
| --- | --- | --- |
| **D-1** | **Automatic profile provisioning** | **Approved:** Lazy, idempotent auto-provisioning via `GET /api/profile` (safe under concurrent first access via `UNIQUE (owner_id)` + PostgreSQL `ON CONFLICT DO NOTHING`, `Cache-Control: no-store`). `PUT`/`PATCH /api/profile` return structured `404` if profile is not yet initialized. No separate public profile creation endpoint. |
| **D-2** | **Default `LifeArea` validation & lifecycle** | **Approved:** Referenced `defaultLifeAreaId` must exist, belong to the authenticated user, and be neither soft-deleted nor archived when selected; invalid/foreign/archived/unavailable references return structured `400` without disclosing foreign data; `null` clears preference. Subsequent archival preserves the stored preference (consumers determine usability via active `LifeArea` state). Subsequent soft deletion clears `defaultLifeAreaId` to `null` transactionally while incrementing `UserProfile.version` once and updating audit fields (rolling back with `409` if profile is at `MAX_ENTITY_VERSION`). Physical deletion protected by `ON DELETE SET NULL`. |
| **D-3** | **Singleton profile API** | **Approved:** Expose only `GET /api/profile`, `PUT /api/profile`, and `PATCH /api/profile` (no plural collection, arbitrary ID lookup, public create, or public delete). |
| **D-4** | **Quiet hours** | **Approved:** Strict 24-hour `HH:mm` format; both `quietHoursStart` and `quietHoursEnd` must be set or both `null`; overnight ranges (`22:00` → `07:00`) supported; identical start/end (`22:00` → `22:00`) rejected; validated on the complete merged profile state during `PATCH`; interpreted in configured IANA timezone. |
| **D-5** | **Time-zone initialization** | **Approved:** Backend default is `'UTC'`; validate supported IANA identifiers (`400` on invalid); no IP inference, no hardcoded `Asia/Colombo`, no automatic mutation of stored timezone. Future frontend handles device timezone detection during onboarding. |
