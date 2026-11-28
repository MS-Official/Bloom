# Bloom — Data Retention, Soft Deletion & Erasure Policy

- **Project:** Bloom (`MS-Official/Bloom`)
- **Architectural Alignment:** AD-4 (Soft deletion for user-owned records with explicit permanent deletion and retention policies)
- **Status:** Proposed Policy — Pending Product Owner Approval

---

## 1. Soft Deletion vs. Hard Deletion Matrix

| Record Class | Delete Behavior | Rationale |
| --- | --- | --- |
| **User-owned business records** (`life_areas`, `tasks`, `goals`, `milestones`, `habits`, `habit_logs`, `daily_plans`, `calendar_events`, `journal_entries`, `mood_check_ins`, `reminders`, and all R2 domain tables) | **Soft Delete** (`deleted_at = now()`, `version = version + 1`) | Enables accidental-delete recovery, gentle undo, and offline sync tombstone propagation across devices |
| **User Profile (`user_profiles`)** | Retained while account is active; **Hard Deleted** on full account erasure | 1:1 with account lifecycle |
| **Privacy Request Audit Logs (`data_export_requests`, `data_deletion_requests`)** | No soft-delete; purged on account erasure or retention expiry | Compliance & auditability |
| **Sync Checkpoints (`sync_checkpoints`)** | **Hard Delete** on device unlink or account erasure | Ephemeral device state |

---

## 2. Retention & Automatic Purge Windows *(Pending PO Confirmation)*

| Data Category | Default Retention Window | Action After Window |
| --- | --- | --- |
| **Soft-deleted user records (`deleted_at IS NOT NULL`)** | **30 days** (recoverable trash / sync tombstone window) | Eligible for permanent `DELETE` purge (either user-triggered via `POST /api/privacy/deletions` with `scope=SOFT_DELETED_PURGE`, or scheduled background purge) |
| **Generated Data Export files (`data_export_requests`)** | **72 hours** after `completed_at` | Export file permanently deleted from private storage; status updated to `EXPIRED` |
| **Full Account Erasure (`scope=FULL_ACCOUNT`)** | **14-day grace period** (cancellable by user) | Atomic transaction hard-deletes all user-owned rows across all 22+ tables and removes `jhi_user` (cascading remaining FKs) |
| **Database Backups (`pg_dump` / volume snapshots)** | **30 days** rolling | Naturally aged out; erasure requests do not require mutating historical immutable backups |

---

## 3. Permanent Erasure Execution Order (`FULL_ACCOUNT`)

When a `FULL_ACCOUNT` deletion request reaches `scheduled_purge_at` (or immediate purge if approved):
1. Delete any generated export files from storage.
2. Within a single PostgreSQL transaction:
   - Delete `jhi_user` row (`WHERE id = :ownerId`), allowing `ON DELETE CASCADE` on `owner_id` FKs to atomically remove all child records across every module.
   - Record an anonymized completion timestamp (no PII retained).
3. Existing JWTs for the deleted `user.id` immediately become invalid on the next request because `JwtStrategy.validate()` verifies the user exists in `jhi_user`.
