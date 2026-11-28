# Bloom — Complete API Endpoint Catalogue

- **Project:** Bloom (`MS-Official/Bloom`)
- **Base Prefix:** `/api` | **OpenAPI Spec:** `/api/v2/api-docs-json`
- **Auth Default:** All endpoints below require `Authorization: Bearer <jwt>` unless marked **Public** or **ADMIN**.
- **Standard CRUD Pattern:** `CRUD(/api/<res>)` denotes `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`.

---

## 1. Existing Core Platform (Domain 1 — IAM) `[MVP — Preserved]`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/authenticate` | Public | Exchange `{ username, password, rememberMe? }` for `{ id_token }` |
| `POST` | `/api/register` | Public | Register new `ROLE_USER` account |
| `GET` | `/api/authenticate` | Auth | Verify token; returns current user's `login` |
| `GET` | `/api/account` | Auth | Get current authenticated user profile |
| `POST` | `/api/account` | Auth | Update current user's name, email, language |
| `POST` | `/api/account/change-password` | Auth | Change current user's password |
| `GET` | `/api/users` | Auth *(AD-5)* | Restricted user summary list (`id`, `login` only) |
| `GET/POST/PUT/DELETE` | `/api/admin/users/**` | ADMIN | Admin user management (preserved) |
| `GET` | `/management/info` | Public | Application health/profile info |

---

## 2. MVP Business Modules (Domains 2–9, 13–15)

| Domain | Resource / Action | Methods & Paths | Key Filters / Purpose |
| --- | --- | --- | --- |
| **2. Profile** | `UserProfile` | `GET /api/profile`, `PUT /api/profile`, `PATCH /api/profile` | Singleton user preferences, timezone, quiet hours, gentle mode |
| **3. Life Areas** *(Spike)* | `LifeArea` | `CRUD(/api/life-areas)`, `POST /api/life-areas/:id/archive` | `isArchived`, `search`, `sort=sortOrder,ASC` |
| **4. Planning** | `CalendarEvent` | `CRUD(/api/calendar-events)` | `from`, `to`, `eventType`, `flexibilityLevel`, `lifeAreaId` |
| | `DailyPlan` | `GET /api/daily-plans`, `GET /api/daily-plans/:planDate`, `PUT /api/daily-plans/:planDate`, `DELETE /api/daily-plans/:id` | Date-keyed upsert per `(ownerId, planDate)` |
| | Combined Agenda | `GET /api/planning/agenda?date=YYYY-MM-DD` | Unified day view: plan + events + scheduled tasks + active habits |
| **5. Tasks** | `Task` | `CRUD(/api/tasks)` | `status`, `priority`, `effortLevel`, `lifeAreaId`, `goalId`, `parentTaskId`, `scheduledDate`, `dueBefore`, `search` |
| | Task Actions | `POST /api/tasks/:id/complete`, `POST /api/tasks/:id/defer` | Mark done (`completedAt`) or gently defer (`scheduledDate`) |
| **6. Goals** | `Goal` | `CRUD(/api/goals)` | `status`, `lifeAreaId`, `search` |
| | `Milestone` | `CRUD(/api/milestones)`, `GET /api/goals/:goalId/milestones`, `POST /api/milestones/:id/complete` | Ordered milestones; completing recalculates `Goal.progressPercent` |
| **7. Habits** | `Habit` | `CRUD(/api/habits)`, `POST /api/habits/:id/pause` | `isPaused`, `lifeAreaId`, `frequencyType`, `preferredTimeOfDay` |
| | `HabitLog` | `GET /api/habits/:habitId/logs`, `POST /api/habits/:habitId/logs`, `DELETE /api/habit-logs/:id` | Upsert by `(habitId, logDate)` with `COMPLETED`/`PARTIAL`/`SKIPPED_GENTLY` |
| | Habit Consistency | `GET /api/habits/:habitId/summary?days=30` | Non-punitive rolling consistency window |
| **8. Journaling** | `JournalEntry` | `CRUD(/api/journal-entries)`, `POST /api/journal-entries/:id/pin` | `entryType`, `from`, `to`, `lifeAreaId`, `isPinned`, `tag`, `search` |
| | Gentle Prompts | `GET /api/journal-entries/prompts` | Optional curated gratitude/reflection prompts |
| **9. Wellbeing** | `MoodCheckIn` | `CRUD(/api/mood-check-ins)` | `from`, `to`, `moodLevel`, `journalEntryId` |
| | Mood Trends | `GET /api/mood-check-ins/trends?from=...&to=...` | Averages for mood/energy/stress + top emotion tags |
| **13. Reminders** | `Reminder` | `CRUD(/api/reminders)` | `status`, `entityType`, `entityId`, `channel` |
| | Reminder Actions | `GET /api/reminders/upcoming`, `POST /api/reminders/:id/snooze`, `POST /api/reminders/:id/dismiss` | Quiet-hours-aware upcoming feed + calm snooze/dismiss |
| **14. Dashboard** | Gentle Overview | `GET /api/dashboard/today`, `GET /api/dashboard/weekly-summary` | Read-only calm daily snapshot & rolling 7-day insights |
| **15. Privacy** | Exports | `POST /api/privacy/exports`, `GET /api/privacy/exports`, `GET /api/privacy/exports/:id`, `GET /api/privacy/exports/:id/download` | Full JSON/CSV personal data export |
| | Deletions | `POST /api/privacy/deletions`, `GET /api/privacy/deletions`, `POST /api/privacy/deletions/:id/cancel` | Soft-deleted purge or grace-period full account erasure |

---

## 3. Release 2 Business Modules (Domains 7-R2, 10–12, 16)

| Domain | Resource / Action | Methods & Paths | Key Filters / Purpose |
| --- | --- | --- | --- |
| **7. Routines** | `Routine` & `RoutineStep` | `CRUD(/api/routines)`, `CRUD(/api/routine-steps)`, `GET /api/routines/:routineId/steps` | `routineType`, `isActive`, ordered steps |
| **10. Health** | `HealthMetricLog` | `CRUD(/api/health-metric-logs)` | `metricType`, `from`, `to` |
| | `ActivitySession` | `CRUD(/api/activity-sessions)` | `activityType`, `intensity`, `from`, `to` |
| | Health Summary | `GET /api/health/summary?from=...&to=...` | Gentle period totals & averages |
| **11. Finance** | `FinanceCategory` | `CRUD(/api/finance-categories)` | `categoryType`, `isArchived` |
| | `FinancialTransaction` | `CRUD(/api/financial-transactions)` | `transactionType`, `categoryId`, `from`, `to`, `currencyCode` |
| | `SavingsGoal` | `CRUD(/api/savings-goals)` | `status`, `lifeAreaId` |
| | Finance Summary | `GET /api/finance/summary?month=YYYY-MM` | Monthly income, expenses, category budgets |
| **12. Career** | `LearningItem` | `CRUD(/api/learning-items)` | `itemType`, `status`, `goalId` |
| | `CareerMilestone` | `CRUD(/api/career-milestones)` | `category`, `from`, `to` |
| **16. Sync** | Offline Delta Sync | `GET /api/sync/pull`, `POST /api/sync/push`, `GET /api/sync/checkpoints`, `DELETE /api/sync/checkpoints/:deviceId` | Delta changes + tombstones; optimistic `version` conflict reporting |
