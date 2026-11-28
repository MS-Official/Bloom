# Bloom — User Stories & Acceptance Criteria

- **Project:** Bloom (`MS-Official/Bloom`)
- **Format:** Story ID (`US-<DOMAIN>-<NN>`), User Story, Acceptance Criteria (Given/When/Then), Release Tier.

---

## 1. Identity & Access Management (`IAM`)
- **US-IAM-01 `[MVP]`:** As a new user, I want to register and log in securely so that my personal records are protected.
  - **AC:** `POST /api/register` rejects duplicate login/email (`400`) and hashes password with bcrypt; `POST /api/authenticate` returns a valid JWT `{ id_token }`; unauthenticated requests to protected endpoints return `401`.
- **US-IAM-02 `[MVP]`:** As a privacy-conscious user, I want my email and roles hidden from unauthenticated callers.
  - **AC:** `GET /api/users` requires valid JWT (`401` if missing) and returns only minimal fields (`id`, `login`).

## 2. User Profile & Preferences (`PROF`)
- **US-PROF-01 `[MVP]`:** As a user, I want to configure my timezone, quiet hours, and gentle mode preferences so Bloom adapts to my schedule without intrusive alerts.
  - **AC:** `GET /api/profile` auto-provisions defaults if missing; `PUT/PATCH /api/profile` validates IANA timezone and `quietHoursStart`/`quietHoursEnd` (`HH:mm`), and rejects a `defaultLifeAreaId` owned by another user (`404`).

## 3. Personal Life Areas (`AREA`)
- **US-AREA-01 `[MVP]`:** As a user, I want to organize my life into custom pillars (e.g., Health, Home, Learning) and archive old ones without losing linked records.
  - **AC:** CRUD on `/api/life-areas` enforces unique active `name` per user (`409` on duplicate); soft-deleting a `LifeArea` preserves linked tasks/goals/habits with `lifeAreaId = null` or intact historical references.

## 4. Life Planning & Calendar (`PLAN`)
- **US-PLAN-01 `[MVP]`:** As a user, I want to plan my day around my energy level (`LOW`, `MEDIUM`, `HIGH`) and flexible events so my schedule feels realistic.
  - **AC:** `PUT /api/daily-plans/:planDate` upserts one plan per `(ownerId, planDate)`; `POST /api/calendar-events` validates `endAt >= startAt` and accepts `flexibilityLevel` (`FIXED`, `FLEXIBLE`, `OPTIONAL`); `GET /api/planning/agenda?date=YYYY-MM-DD` returns combined events, tasks, habits, and daily plan.

## 5. Task & Productivity Management (`TASK`)
- **US-TASK-01 `[MVP]`:** As a user, I want to break tasks into small subtasks and tag their effort level (`QUICK`, `MODERATE`, `DEEP`) so I can pick manageable work.
  - **AC:** `POST /api/tasks` validates `parentTaskId` ownership and nesting depth (`<= 2`); `GET /api/tasks` supports filtering by `status`, `effortLevel`, `lifeAreaId`, `goalId`, and `scheduledDate`.
- **US-TASK-02 `[MVP]`:** As a user, I want to defer a task to another day without seeing red overdue penalties.
  - **AC:** `POST /api/tasks/:id/defer` updates `scheduledDate` and sets `status=DEFERRED` (or keeps `TODO` on new date) without recording any penalty counter; `POST /api/tasks/:id/complete` sets `status=DONE` and `completedAt`.

## 6. Goals & Milestones (`GOAL`)
- **US-GOAL-01 `[MVP]`:** As a user, I want to define meaningful goals with a personal "why" and break them into milestones that update progress gently.
  - **AC:** CRUD on `/api/goals` and `/api/milestones` enforces ownership; completing a milestone via `POST /api/milestones/:id/complete` sets `completedAt` and recalculates `Goal.progressPercent` atomically within a transaction.

## 7. Habits & Routines (`HABIT`)
- **US-HABIT-01 `[MVP]`:** As a user, I want to log habits as `COMPLETED`, `PARTIAL`, or `SKIPPED_GENTLY` and pause habits during busy seasons without losing my history.
  - **AC:** `POST /api/habits/:id/logs` upserts one `HabitLog` per `(habitId, logDate)`; `GET /api/habits/:id/summary` returns rolling 7-day and 30-day consistency counts without punitive streak resets.
- **US-HABIT-02 `[R2]`:** As a user, I want to group habits and small steps into calm morning/evening routines.
  - **AC:** CRUD on `/api/routines` and `/api/routine-steps` preserves step `sortOrder` and optional `habitId` links.

## 8. Personal Journaling & Gratitude (`JRNL`)
- **US-JRNL-01 `[MVP]`:** As a user, I want a private space for freeform journaling, gratitude notes, and optional gentle prompts.
  - **AC:** CRUD on `/api/journal-entries` enforces strict `owner_id` isolation, supports `entryType`, `tags`, `isPinned`, date-range filtering, and keyword search; journal content is never written to server logs.

## 9. Mental Wellbeing & Mood Tracking (`MOOD`)
- **US-MOOD-01 `[MVP]`:** As a user, I want to quickly log my mood, energy, and stress with emotion tags and view calm trends over time.
  - **AC:** `POST /api/mood-check-ins` validates `moodLevel`/`energyLevel`/`stressLevel` (`1..5`) and optional `journalEntryId` ownership; `GET /api/mood-check-ins/trends` returns date-range averages and top emotion tags.

## 10. Health & Fitness (`HLTH`)
- **US-HLTH-01 `[R2]`:** As a user, I want to track sleep, hydration, steps, and gentle movement sessions alongside my wellbeing.
  - **AC:** CRUD on `/api/health-metric-logs` and `/api/activity-sessions` validates positive numeric values and units; `GET /api/health/summary` aggregates period totals/averages.

## 11. Personal Finance (`FIN`)
- **US-FIN-01 `[R2]`:** As a user, I want to track personal income, expenses, budgets, and savings goals privately.
  - **AC:** CRUD on `/api/finance-categories`, `/api/financial-transactions`, and `/api/savings-goals` stores exact `numeric(12,2)` amounts and ISO-4217 currency codes; `GET /api/finance/summary` returns monthly income/expense/budget comparisons.

## 12. Career & Education (`CAREER`)
- **US-CAREER-01 `[R2]`:** As a user, I want to track courses, books, skills, and career milestones at my own pace.
  - **AC:** CRUD on `/api/learning-items` and `/api/career-milestones` validates `progressPercent` (`0..100`) and optional `goalId` ownership.

## 13. Reminders & Notifications (`REM`)
- **US-REM-01 `[MVP]`:** As a user, I want opt-in reminders that respect my quiet hours and can be snoozed or dismissed effortlessly.
  - **AC:** `GET /api/reminders/upcoming` excludes reminders silenced by `notificationsEnabled=false` or quiet hours; `POST /api/reminders/:id/snooze` sets `status=SNOOZED` and `snoozedUntil`; `POST /api/reminders/:id/dismiss` sets `status=DISMISSED`.

## 14. Dashboard & Personal Analytics (`DASH`)
- **US-DASH-01 `[MVP]`:** As a user, I want a calm daily home screen and weekly reflection summary that highlights progress without guilt.
  - **AC:** `GET /api/dashboard/today` returns `DailyPlan`, today's events, scheduled tasks, active habits + today's logs, latest mood, and upcoming reminders in `< 300ms` p95; `GET /api/dashboard/weekly-summary` returns rolling 7-day non-punitive insights.

## 15. Privacy & Data Management (`PRIV`)
- **US-PRIV-01 `[MVP]`:** As a user, I want to export all my personal data and permanently purge deleted items or my full account whenever I choose.
  - **AC:** `POST /api/privacy/exports` creates a tracked `DataExportRequest` (`JSON`/`CSV`); `POST /api/privacy/deletions` executes `SOFT_DELETED_PURGE` or schedules `FULL_ACCOUNT` erasure with grace-period cancellation (`POST /api/privacy/deletions/:id/cancel`).

## 16. Offline Support & Cross-Device Synchronization (`SYNC`)
- **US-SYNC-01 `[R2]`:** As a mobile user, I want to journal, check off tasks, and log habits offline and sync seamlessly across devices.
  - **AC:** `GET /api/sync/pull` returns delta changes + soft-delete tombstones since cursor; `POST /api/sync/push` validates optimistic `version` numbers and returns structured conflict payloads without silent data loss.
