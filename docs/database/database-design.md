# Bloom — Database Design Overview

- **Project:** Bloom (`MS-Official/Bloom`)
- **Database Engine:** PostgreSQL `18.6` (Production & Development), `better-sqlite3` (Automated Tests)
- **ORM:** TypeORM `1.1.1` with explicit, reversible migrations (`synchronize: false` in `dev`/`prod`)
- **Status:** Proposed Design — Pending Product Owner Approval

---

## 1. Core Design Principles

1. **Preserve Existing IAM Tables:** `jhi_user` (`id: SERIAL`), `jhi_authority` (`name: varchar`), and `jhi_user_authorities_jhi_authority` remain untouched to preserve existing authentication, migrations, and data.
2. **Unified User-Owned Base (`AuditableOwnedEntity`):** Every new user-owned business table includes:
   - `id`: `uuid` PK (`gen_random_uuid()`) *(AD-1 — subject to CRUDForge PK verification; see [crudforge-verification-plan.md](../architecture/crudforge-verification-plan.md))*
   - `owner_id`: `integer NOT NULL REFERENCES jhi_user(id) ON DELETE CASCADE`
   - `version`: `integer NOT NULL DEFAULT 1` (optimistic locking for offline/cross-device sync)
   - `created_by`: `varchar(100) NULL`
   - `created_date`: `timestamptz NOT NULL DEFAULT now()`
   - `last_modified_by`: `varchar(100) NULL`
   - `last_modified_date`: `timestamptz NOT NULL DEFAULT now()`
   - `deleted_at`: `timestamptz NULL` (soft-delete tombstone per AD-4)
3. **Date vs. Timestamp Discipline:**
   - Calendar dates (`plan_date`, `log_date`, `entry_date`, `due_date`, `scheduled_date`, `target_date`, `transaction_date`, `occurred_on`) use PostgreSQL `date` (`YYYY-MM-DD`) so travel/DST never shifts a user's day.
   - Moments in time (`start_at`, `end_at`, `checked_in_at`, `recorded_at`, `remind_at`, `completed_at`, audit columns) use PostgreSQL `timestamptz` (UTC).
4. **Exact Numeric Precision for Finance & Health:** Financial amounts use `numeric(12,2)` (never `float`/`double`); health metrics use `numeric(10,2)`.
5. **No Overengineering / Zero Duplicate Tables:** Domain 14 (`DashboardModule`) aggregates across existing tables using indexed read queries rather than maintaining redundant materialized/snapshot tables in MVP.
6. **PostgreSQL Enums vs. Check-Constrained `varchar`:** Use `varchar(32)` + `CHECK` constraints (or TypeORM enum backed by `varchar`) instead of rigid PostgreSQL `CREATE TYPE ... AS ENUM` where frequent enum evolution is expected, ensuring effortless migrations and SQLite test parity.

---

## 2. Complete Entity Inventory (26 Tables Total)

| Category | Count | Tables |
| --- | ---: | --- |
| **Existing IAM Core (Preserved)** | 3 | `jhi_user`, `jhi_authority`, `jhi_user_authorities_jhi_authority` |
| **MVP New Business Tables** | 14 | `user_profiles`, `life_areas`, `calendar_events`, `daily_plans`, `tasks`, `goals`, `milestones`, `habits`, `habit_logs`, `journal_entries`, `mood_check_ins`, `reminders`, `data_export_requests`, `data_deletion_requests` |
| **Release 2 Business Tables** | 10 | `routines`, `routine_steps`, `health_metric_logs`, `activity_sessions`, `finance_categories`, `financial_transactions`, `savings_goals`, `learning_items`, `career_milestones`, `sync_checkpoints` |

---

## 3. Sensitive Data Classification & Security Controls

| Sensitivity Tier | Tables / Columns | Required Controls |
| --- | --- | --- |
| **Tier 1 — Restricted (Credentials & Auth)** | `jhi_user.password`, `activation_key`, `reset_key`, JWT secrets | `bcrypt` hashing (`>=10` rounds), `@Exclude()` in DTOs, never logged, env-only JWT secrets |
| **Tier 2 — High-Sensitivity Personal** | `journal_entries.content`, `mood_check_ins` (`trigger_note`, `coping_note`, `emotion_tags`), `health_metric_logs`, `activity_sessions`, `financial_transactions`, `savings_goals`, `data_export_requests.storage_key` | Strict `owner_id` query scoping (404 on mismatch), zero body logging, TLS in transit, disk encryption at rest, short-lived export expiration (`24h–72h`), explicit permanent erasure support |
| **Tier 3 — Private Personal** | `user_profiles`, `life_areas`, `calendar_events`, `daily_plans`, `tasks`, `goals`, `milestones`, `habits`, `habit_logs`, `routines`, `routine_steps`, `learning_items`, `career_milestones`, `reminders`, `sync_checkpoints` | Strict `owner_id` query scoping, soft-delete + retention purge, private by default |

---

## 4. Migration & SQLite Test Parity Strategy

- **PostgreSQL (`dev`/`prod`):** Explicit timestamped TypeORM migrations (`up` & `down`) using `migrationsTransactionMode: 'each'`.
- **SQLite (`test`):** Avoid PostgreSQL-only column types where simple portable alternatives exist (e.g., store `tags`/`emotion_tags` as `simple-json` or `jsonb` with SQLite `text` fallback in TypeORM) so the fast in-memory `better-sqlite3` E2E test suite continues running in `< 10s`.
