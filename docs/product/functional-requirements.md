# Bloom — Functional Requirements

- **Project:** Bloom (`MS-Official/Bloom`)
- **Convention:** `FR-<DOMAIN>-<NN>` unique requirement IDs; Release tags: `[MVP]` or `[R2]`.

---

## Domain 1: Identity & Access Management (`IAM`)
- **FR-IAM-01 `[MVP]`:** Users shall register with unique `login`, valid `email`, and password (bcrypt-hashed) and authenticate via `POST /api/authenticate` to obtain a signed JWT.
- **FR-IAM-02 `[MVP]`:** Authenticated users shall retrieve and update their basic account details (`GET/POST /api/account`) and change their password (`POST /api/account/change-password`).
- **FR-IAM-03 `[MVP]`:** System shall enforce role-based access (`ROLE_USER`, `ROLE_ADMIN`) via `AuthGuard` and `RolesGuard`, restricting `/api/admin/users/**` to `ROLE_ADMIN`.
- **FR-IAM-04 `[MVP]`:** Public user exposure (`GET /api/users`) shall be protected by authentication and restricted to non-sensitive projection fields (`id`, `login`) per AD-5.
- **FR-IAM-05 `[R2]`:** System shall support secure account activation and email-verified password reset flows (replacing current HTTP 500 stubs).

## Domain 2: User Profile & Preferences (`PROF`)
- **FR-PROF-01 `[MVP]`:** Each authenticated user shall have a single private `UserProfile` automatically provisioned on first access (or registration) with sensible gentle defaults.
- **FR-PROF-02 `[MVP]`:** Users shall configure `displayName`, `timezone` (IANA), `locale`, `weekStartsOn` (`MONDAY`/`SUNDAY`), `themePreference`, `gentleModeEnabled`, `notificationsEnabled`, and `quietHoursStart`/`quietHoursEnd`.
- **FR-PROF-03 `[MVP]`:** Users may optionally set a `defaultLifeAreaId` referencing one of their own active `LifeArea` records.

## Domain 3: Personal Life Areas (`AREA`)
- **FR-AREA-01 `[MVP]`:** Users shall create, view, update, reorder (`sortOrder`), archive (`isArchived`), and soft-delete personal `LifeArea` categories (e.g., Health, Career, Home, Creativity).
- **FR-AREA-02 `[MVP]`:** `LifeArea.name` shall be unique per active (non-deleted) user scope.
- **FR-AREA-03 `[MVP]`:** Deleting or archiving a `LifeArea` shall not delete linked tasks, goals, habits, or journal entries (foreign keys use `ON DELETE SET NULL`).

## Domain 4: Life Planning & Calendar (`PLAN`)
- **FR-PLAN-01 `[MVP]`:** Users shall create, update, list (by date range), and soft-delete `CalendarEvent` records with `startAt`, `endAt`, `isAllDay`, `timezone`, `eventType`, and `flexibilityLevel` (`FIXED`, `FLEXIBLE`, `OPTIONAL`).
- **FR-PLAN-02 `[MVP]`:** System shall validate `endAt >= startAt` for non-all-day events and support optional RFC 5545 `recurrenceRule` strings.
- **FR-PLAN-03 `[MVP]`:** Users shall create/upsert one `DailyPlan` per calendar date (`planDate`) capturing `topFocusNote`, `energyExpectation` (`LOW`, `MEDIUM`, `HIGH`), and `reflectionNote`.
- **FR-PLAN-04 `[MVP]`:** System shall provide a combined daily agenda endpoint returning the day's `DailyPlan`, `CalendarEvent`s, scheduled `Task`s, and active `Habit`s.

## Domain 5: Task & Productivity Management (`TASK`)
- **FR-TASK-01 `[MVP]`:** Users shall create, read, update, filter, sort, and soft-delete `Task` records with `status` (`TODO`, `IN_PROGRESS`, `DONE`, `DEFERRED`, `ARCHIVED`), `priority`, `effortLevel` (`QUICK`, `MODERATE`, `DEEP`), `dueDate`, and `scheduledDate`.
- **FR-TASK-02 `[MVP]`:** Users shall optionally break tasks into manageable subtasks via `parentTaskId` (self-referencing FK, max nesting depth enforced at service layer, default 2 levels) and link tasks to a `LifeArea` or `Goal`.
- **FR-TASK-03 `[MVP]`:** System shall provide a custom `POST /api/tasks/:id/complete` action (sets `status=DONE`, `completedAt=now`) and `POST /api/tasks/:id/defer` action (moves `scheduledDate` forward gently without penalty flags).

## Domain 6: Goals & Milestones (`GOAL`)
- **FR-GOAL-01 `[MVP]`:** Users shall create, update, pause, complete, archive, and soft-delete `Goal` records with `title`, `description`, `motivationWhy`, `targetDate`, and `progressPercent` (`0..100`).
- **FR-GOAL-02 `[MVP]`:** Users shall manage ordered `Milestone` records under a `Goal` (`PENDING`, `COMPLETED`), with automatic optional recalculation of `Goal.progressPercent` when milestones are completed.
- **FR-GOAL-03 `[MVP]`:** Completing or pausing a `Goal` shall preserve all linked milestones and tasks for historical reflection.

## Domain 7: Habits & Routines (`HABIT`)
- **FR-HABIT-01 `[MVP]`:** Users shall create, update, pause (`isPaused`), and soft-delete `Habit` definitions with `frequencyType` (`DAILY`, `WEEKLY`, `FLEXIBLE`), `targetDaysPerWeek` (`1..7`), `preferredTimeOfDay`, and `cueNote`.
- **FR-HABIT-02 `[MVP]`:** Users shall log habit check-ins (`HabitLog`) per `(habitId, logDate)` with non-punitive statuses: `COMPLETED`, `PARTIAL`, or `SKIPPED_GENTLY`, plus an optional note.
- **FR-HABIT-03 `[MVP]`:** System shall compute gentle rolling consistency summaries (e.g., completed/partial days in last 7 or 30 days) and shall **never** enforce punitive streak resets.
- **FR-HABIT-04 `[R2]`:** Users shall create ordered `Routine` templates (`MORNING`, `EVENING`, `WIND_DOWN`, `CUSTOM`) containing `RoutineStep` items optionally linked to `Habit` records.

## Domain 8: Personal Journaling & Gratitude (`JRNL`)
- **FR-JRNL-01 `[MVP]`:** Users shall create, read, update, pin/unpin, tag, search, and soft-delete private `JournalEntry` records (`FREEFORM`, `GRATITUDE`, `REFLECTION`, `PROMPTED`).
- **FR-JRNL-02 `[MVP]`:** Users shall filter entries by `entryType`, date range (`entryDate`), `lifeAreaId`, `isPinned`, tag, and keyword search.
- **FR-JRNL-03 `[MVP]`:** System shall provide an optional curated non-intrusive reflection/gratitude prompt endpoint (`GET /api/journal-entries/prompts`).

## Domain 9: Mental Wellbeing & Mood Tracking (`MOOD`)
- **FR-MOOD-01 `[MVP]`:** Users shall log `MoodCheckIn` entries with `checkedInAt`, `moodLevel` (`1..5`), optional `energyLevel` (`1..5`), optional `stressLevel` (`1..5`), `emotionTags`, `triggerNote`, and `copingNote`.
- **FR-MOOD-02 `[MVP]`:** Users may optionally associate a `MoodCheckIn` with a `JournalEntry`.
- **FR-MOOD-03 `[MVP]`:** System shall provide a gentle trend summary endpoint (`GET /api/mood-check-ins/trends`) aggregating average mood/energy/stress and top emotion tags over a user-selected date range.

## Domain 10: Health & Fitness (`HLTH`)
- **FR-HLTH-01 `[R2]`:** Users shall log `HealthMetricLog` records (`SLEEP_HOURS`, `WATER_ML`, `STEPS`, `WEIGHT_KG`, `HEART_RATE_BPM`, `MINDFUL_MINUTES`) with `valueNumeric`, `unit`, and `recordedAt`.
- **FR-HLTH-02 `[R2]`:** Users shall log `ActivitySession` records (`WALK`, `RUN`, `YOGA`, `STRENGTH`, `CYCLING`, `SWIM`, `STRETCH`, `OTHER`) with `durationMinutes`, `intensity` (`GENTLE`, `MODERATE`, `VIGOROUS`), and `startedAt`.
- **FR-HLTH-03 `[R2]`:** System shall provide weekly/monthly health summaries without clinical claims or punitive calorie-deficit targets.

## Domain 11: Personal Finance (`FIN`)
- **FR-FIN-01 `[R2]`:** Users shall manage custom `FinanceCategory` records (`INCOME`, `EXPENSE`, `SAVINGS`) with optional `monthlyBudgetLimit`.
- **FR-FIN-02 `[R2]`:** Users shall record `FinancialTransaction` entries (`INCOME`, `EXPENSE`, `TRANSFER`) using exact decimal storage (`numeric(12,2)`) and ISO-4217 `currencyCode`.
- **FR-FIN-03 `[R2]`:** Users shall track `SavingsGoal` targets (`targetAmount`, `currentAmount`, `targetDate`) and query monthly cashflow/category summaries (`GET /api/finance/summary`).

## Domain 12: Career & Education (`CAREER`)
- **FR-CAREER-01 `[R2]`:** Users shall manage `LearningItem` records (`COURSE`, `BOOK`, `CERTIFICATION`, `SKILL`, `PROJECT`) with `status`, `progressPercent`, `targetDate`, and optional `goalId`.
- **FR-CAREER-02 `[R2]`:** Users shall record `CareerMilestone` entries (`ROLE`, `ACHIEVEMENT`, `FEEDBACK`, `PORTFOLIO`, `NETWORKING`) with `occurredOn` and optional `externalUrl`.

## Domain 13: Reminders & Notifications (`REM`)
- **FR-REM-01 `[MVP]`:** Users shall create, update, snooze (`POST /api/reminders/:id/snooze`), dismiss (`POST /api/reminders/:id/dismiss`), and cancel optional `Reminder` records linked to `TASK`, `CALENDAR_EVENT`, `HABIT`, or `CUSTOM`.
- **FR-REM-02 `[MVP]`:** System shall respect `UserProfile.notificationsEnabled` and `quietHoursStart`/`quietHoursEnd` when computing due/upcoming reminders (`GET /api/reminders/upcoming`).
- **FR-REM-03 `[R2]`:** System shall support device push token registration and Capacitor push notification dispatch.

## Domain 14: Dashboard & Personal Analytics (`DASH`)
- **FR-DASH-01 `[MVP]`:** System shall provide `GET /api/dashboard/today` returning a consolidated, calm snapshot: `DailyPlan`, today's `CalendarEvent`s, scheduled/due `Task`s, active `Habit`s with today's status, latest `MoodCheckIn`, and upcoming `Reminder`s.
- **FR-DASH-02 `[MVP]`:** System shall provide `GET /api/dashboard/weekly-summary` showing non-punitive rolling metrics (tasks completed, habit consistency, mood/energy trends, active goals progress, life area balance).
- **FR-DASH-03 `[R2]`:** Extend weekly/monthly summary to include optional Health, Finance, and Learning widgets.

## Domain 15: Privacy & Data Management (`PRIV`)
- **FR-PRIV-01 `[MVP]`:** Users shall request a full personal data export (`POST /api/privacy/exports`, `JSON` or `CSV`) covering all user-owned records and check/download completed exports (`GET /api/privacy/exports/:id`).
- **FR-PRIV-02 `[MVP]`:** Users shall permanently purge their own soft-deleted records (`POST /api/privacy/deletions` with `scope=SOFT_DELETED_PURGE`) or request full account erasure (`scope=FULL_ACCOUNT`) with a configurable grace period and cancellation option.

## Domain 16: Offline Support & Cross-Device Synchronization (`SYNC`)
- **FR-SYNC-01 `[MVP-Prep]`:** All sync-eligible user-owned entities shall include `version` (optimistic locking), `last_modified_date` (`timestamptz`), and `deleted_at` (soft-delete tombstone).
- **FR-SYNC-02 `[R2]`:** Clients shall pull incremental changes since a cursor (`GET /api/sync/pull?since=<timestamp>&deviceId=<id>`) including soft-deleted tombstones.
- **FR-SYNC-03 `[R2]`:** Clients shall push batched offline mutations (`POST /api/sync/push`) with `version` checks, returning per-record status (`APPLIED`, `CONFLICT`, `REJECTED`) and server state on conflict.
- **FR-SYNC-04 `[R2]`:** System shall track per-device `SyncCheckpoint` records (`deviceId`, `platform`, `lastSyncedAt`).
