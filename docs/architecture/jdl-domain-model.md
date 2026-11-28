# Bloom — JDL Domain Model Reference

- **Single Source of Truth:** `backend/jdl/Bloom.jdl`
- **Generator Compatibility:** NHipster `4.2.0` (`generator-jhipster@9.4.0`), PostgreSQL `18.6`, Numeric PKs (`SERIAL` / `integer`), JWT auth, Monolith.
- **Preserved Core:** `User` (`jhi_user`) and `Authority` (`jhi_authority`) are never regenerated.

---

## 1. Model Inventory (`backend/jdl/Bloom.jdl`)

- **Enums:** 32 domain enums covering Planning, Tasks, Goals, Habits, Routines, Journaling, Health, Finance, Career, Reminders, Privacy, and Sync.
- **Entities:** **24 business entities** cleanly partitioned into **MVP (14)** and **Release 2 (10)**:
  - **MVP (14 entities):** `UserProfile`, `LifeArea` *(Stage 1 PoC — implemented)*, `CalendarEvent`, `DailyPlan`, `Task`, `Goal`, `Milestone`, `Habit`, `HabitLog`, `JournalEntry`, `MoodCheckIn`, `Reminder`, `DataExportRequest`, `DataDeletionRequest`.
  - **Release 2 (10 entities):** `Routine`, `RoutineStep`, `HealthMetricLog`, `ActivitySession`, `FinanceCategory`, `FinancialTransaction`, `SavingsGoal`, `LearningItem`, `CareerMilestone`, `SyncCheckpoint`.
- **Relationships:**
  - `1` `OneToOne` (`UserProfile.owner -> User`)
  - `23` `ManyToOne` ownership relationships (`<Entity>.owner -> User with builtInEntity`)
  - `16` domain `ManyToOne` relationships (`lifeArea`, `goal`, `parentTask`, `habit`, `journalEntry`, `routine`, `category`)

---

## 2. Shared Backend Cross-Cutting Columns (Not Repeated in JDL)

All user-owned entities inherit from `AuditableOwnedEntity` (`backend/server/src/common/entities/auditable-owned.entity.ts`):
- `id`: `integer` (`SERIAL`, auto-increment numeric PK — ADR-001)
- `owner_id`: `integer NOT NULL REFERENCES jhi_user(id) ON DELETE CASCADE`
- `version`: `integer NOT NULL DEFAULT 1` (`@VersionColumn()` optimistic locking)
- `created_by`, `created_date`, `last_modified_by`, `last_modified_date`
- `deleted_at`: `timestamptz NULL` (`@DeleteDateColumn()` soft delete — ADR-004)

---

## 3. Recommended Incremental Generation Sequence (Post-PoC Review)

Generate and harden entities in small, dependency-ordered vertical slices (never all 24 at once):
1. **Wave 1 (Stage 1 PoC — Done):** `LifeArea` (PR open for review).
2. **Wave 2 (Profile):** `UserProfile` (1:1 singleton with `User`, optional `defaultLifeArea`).
3. **Wave 3 (Goals & Tasks):** `Goal`, `Milestone`, `Task` (self-ref subtasks + `complete`/`defer`).
4. **Wave 4 (Habits & Planning):** `Habit`, `HabitLog`, `DailyPlan`, `CalendarEvent` (+ `/api/planning/agenda`).
5. **Wave 5 (Journal, Wellbeing & Reminders):** `JournalEntry` (`tags` JSONB), `MoodCheckIn` (`emotionTags` JSONB), `Reminder` (quiet-hours aware).
6. **Wave 6 (Dashboard & Privacy):** Read-only `DashboardModule`, `DataExportRequest`, `DataDeletionRequest`.
7. **Wave 7 (Release 2):** `Routine`, `RoutineStep`, `HealthMetricLog`, `ActivitySession`, `FinanceCategory`, `FinancialTransaction`, `SavingsGoal`, `LearningItem`, `CareerMilestone`, `SyncCheckpoint`.
