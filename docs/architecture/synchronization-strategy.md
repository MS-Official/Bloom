# Bloom — Offline Support & Cross-Device Synchronization Strategy

- **Project:** Bloom (`MS-Official/Bloom`)
- **Delivery Split:** Sync metadata columns built into **MVP** tables from Day 1; full offline delta sync endpoints & Capacitor SQLite engine delivered in **Release 2 (M7)**.

---

## 1. Sync Metadata Built Into Every Sync-Eligible Entity (Day 1)

Every user-owned business entity includes:
- `id` (`uuid` — safe for offline client-side UUID generation without server round-trips)
- `version` (`integer`, `@VersionColumn()`, starts at `1`, increments on every write)
- `last_modified_date` (`timestamptz`, indexed with `(owner_id, last_modified_date)`)
- `deleted_at` (`timestamptz NULL`, soft-delete tombstone so offline devices learn about deletions)

---

## 2. Delta Pull Protocol (`GET /api/sync/pull`) `[R2]`

- **Request:** `GET /api/sync/pull?deviceId=<id>&since=<iso-timestamp>&entities=tasks,habits,journal_entries&limit=200`
- **Behavior:**
  1. Queries each requested entity table for `WHERE owner_id = :ownerId AND last_modified_date > :since ORDER BY last_modified_date ASC` (including `deleted_at IS NOT NULL` tombstones).
  2. Returns `{ changes: { tasks: { upserted: [...], deleted: [{ id, deletedAt, version }] }, ... }, nextCursor, hasMore }`.
  3. Updates `sync_checkpoints.last_synced_at` and `last_sync_cursor` for `(owner_id, device_id)`.

---

## 3. Batched Push & Conflict Resolution (`POST /api/sync/push`) `[R2]`

- **Request:** Batched array of mutations per entity: `{ deviceId, mutations: [{ entity, operation: 'UPSERT' | 'DELETE', id, expectedVersion, payload }] }`.
- **Conflict Handling (Optimistic Concurrency):**
  - **New record (`expectedVersion === 0`):** Insert with `version = 1` (idempotent on duplicate `id` + matching payload).
  - **Existing record (`expectedVersion === server.version`):** Apply update/soft-delete inside a transaction, incrementing `version` to `server.version + 1`.
  - **Stale write (`expectedVersion < server.version`):** Do **not** silently overwrite! Return status `CONFLICT` with the current `serverRecord` so the client can apply gentle domain-appropriate resolution:
    - **Journal entries / Notes:** Preserve both versions (never silently drop user writing — offer merge/copy).
    - **Tasks / Habits / Profile:** Present server vs. local diff or apply explicit client-chosen winner (`forceVersion`).

---

## 4. Tombstone & Clock-Skew Safety

- **Server-authoritative sync timestamps:** `last_modified_date` is always stamped by PostgreSQL (`now()`), never client clocks.
- **Tombstone retention window:** Soft-deleted records remain for 30 days. If a device's `last_synced_at` is older than 30 days, `/api/sync/pull` returns `requiresFullResync: true` so the device performs a clean full pull.
