# Bloom — Database Indexing Strategy

- **Project:** Bloom (`MS-Official/Bloom`)
- **Target:** PostgreSQL 18.6 (partial indexes `WHERE deleted_at IS NULL` optimize active-record queries while keeping index size compact).

---

## 1. Universal Indexing Rules

1. **Every user-owned table** gets a composite index starting with `owner_id` (the primary isolation predicate on every query).
2. **Sync delta index:** Every sync-eligible table gets `(owner_id, last_modified_date)` (unfiltered, so soft-delete tombstones are included in `GET /api/sync/pull`).
3. **Every foreign key column** gets an explicit B-tree index (PostgreSQL does not auto-index FK columns).
4. **Partial unique indexes** (`WHERE deleted_at IS NULL`) allow users to re-create a `LifeArea`, `DailyPlan`, `HabitLog`, or `FinanceCategory` after soft-deleting an earlier one.

---

## 2. Table-by-Table Index Catalogue

| Table | Index Name | Columns / Expression | Type | Query Pattern Served |
| --- | --- | --- | --- | --- |
| `user_profiles` | `uq_user_profiles_owner` | `(owner_id)` | Unique | 1:1 profile lookup |
| `life_areas` | `uq_life_areas_owner_name_active` | `(owner_id, lower(name)) WHERE deleted_at IS NULL` | Partial Unique | Active duplicate prevention |
| `life_areas` | `idx_life_areas_owner_sort` | `(owner_id, is_archived, sort_order) WHERE deleted_at IS NULL` | Partial B-tree | Active sorted picker list |
| `daily_plans` | `uq_daily_plans_owner_date_active` | `(owner_id, plan_date) WHERE deleted_at IS NULL` | Partial Unique | Upsert/fetch daily plan |
| `calendar_events` | `idx_calendar_events_owner_range` | `(owner_id, start_at, end_at) WHERE deleted_at IS NULL` | Partial B-tree | Agenda & calendar range queries |
| `calendar_events` | `idx_calendar_events_life_area` | `(life_area_id)` | B-tree | FK lookup / cleanup |
| `tasks` | `idx_tasks_owner_status_sched` | `(owner_id, status, scheduled_date) WHERE deleted_at IS NULL` | Partial B-tree | Today's tasks & status filters |
| `tasks` | `idx_tasks_owner_due` | `(owner_id, due_date) WHERE deleted_at IS NULL` | Partial B-tree | Upcoming due dates |
| `tasks` | `idx_tasks_fks` | `(life_area_id)`, `(goal_id)`, `(parent_task_id)` | B-tree (3) | Relation & subtask lookups |
| `goals` | `idx_goals_owner_status` | `(owner_id, status, target_date) WHERE deleted_at IS NULL` | Partial B-tree | Active goals dashboard |
| `milestones` | `idx_milestones_goal_sort` | `(goal_id, sort_order) WHERE deleted_at IS NULL` | Partial B-tree | Ordered milestones per goal |
| `habits` | `idx_habits_owner_active` | `(owner_id, is_paused) WHERE deleted_at IS NULL` | Partial B-tree | Active habits list |
| `habit_logs` | `uq_habit_logs_owner_habit_date` | `(owner_id, habit_id, log_date) WHERE deleted_at IS NULL` | Partial Unique | Daily upsert & rolling consistency |
| `routines` *(R2)* | `idx_routines_owner_active` | `(owner_id, is_active) WHERE deleted_at IS NULL` | Partial B-tree | Active routines |
| `routine_steps` *(R2)* | `idx_routine_steps_routine_sort` | `(routine_id, sort_order) WHERE deleted_at IS NULL` | Partial B-tree | Ordered steps |
| `journal_entries` | `idx_journal_owner_date` | `(owner_id, entry_date DESC, is_pinned) WHERE deleted_at IS NULL` | Partial B-tree | Chronological & pinned feed |
| `mood_check_ins` | `idx_mood_owner_checked_at` | `(owner_id, checked_in_at DESC) WHERE deleted_at IS NULL` | Partial B-tree | Latest check-in & trend window |
| `health_metric_logs` *(R2)* | `idx_health_owner_type_time` | `(owner_id, metric_type, recorded_at DESC) WHERE deleted_at IS NULL` | Partial B-tree | Metric history & summaries |
| `activity_sessions` *(R2)* | `idx_activity_owner_started` | `(owner_id, started_at DESC) WHERE deleted_at IS NULL` | Partial B-tree | Weekly activity feed |
| `finance_categories` *(R2)* | `uq_fin_cat_owner_name_active` | `(owner_id, lower(name)) WHERE deleted_at IS NULL` | Partial Unique | Category uniqueness |
| `financial_transactions` *(R2)* | `idx_fin_tx_owner_date` | `(owner_id, transaction_date DESC, category_id) WHERE deleted_at IS NULL` | Partial B-tree | Monthly cashflow & budgets |
| `savings_goals` *(R2)* | `idx_savings_owner_status` | `(owner_id, status) WHERE deleted_at IS NULL` | Partial B-tree | Active savings targets |
| `learning_items` *(R2)* | `idx_learning_owner_status` | `(owner_id, status) WHERE deleted_at IS NULL` | Partial B-tree | Active courses/books |
| `career_milestones` *(R2)* | `idx_career_owner_date` | `(owner_id, occurred_on DESC) WHERE deleted_at IS NULL` | Partial B-tree | Career timeline |
| `reminders` | `idx_reminders_owner_due` | `(owner_id, status, remind_at) WHERE deleted_at IS NULL` | Partial B-tree | Upcoming reminders & quiet hours |
| `reminders` | `idx_reminders_entity` | `(owner_id, entity_type, entity_id) WHERE deleted_at IS NULL` | Partial B-tree | Orphan reminder cancellation |
| `sync_checkpoints` *(R2)* | `uq_sync_owner_device` | `(owner_id, device_id)` | Unique | Device cursor lookup |
| *All sync tables* | `idx_<table>_sync` | `(owner_id, last_modified_date)` | B-tree | `GET /api/sync/pull` delta queries |
