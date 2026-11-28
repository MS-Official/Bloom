# Bloom — Recommended MVP Scope

- **Project:** Bloom (`MS-Official/Bloom`)
- **Status:** Recommended Baseline — Pending Product Owner Approval

---

## 1. MVP Scope Rationale

The MVP delivers a complete, calm, daily-use personal companion covering planning, tasks, goals, gentle habits, journaling, mood awareness, optional reminders, a unified gentle dashboard, and full privacy controls — while deferring specialized secondary trackers (Health, Finance, Career, Routines) and full bidirectional offline sync to Release 2 (with sync metadata columns already built into MVP tables from Day 1).

## 2. MVP vs. Release 2 Classification

| Domain | MVP Scope (Release 1) | Deferred to Release 2+ |
| --- | --- | --- |
| **1. IAM** | Existing JWT auth, registration, account, password change, hardened `GET /api/users` (AD-5) | Email-verified account activation & password reset flows |
| **2. User Profile** | `UserProfile` (timezone, locale, gentle mode, quiet hours, notification toggle, default life area) | Advanced theme presets / multi-profile customizations |
| **3. Life Areas** | `LifeArea` full CRUD + archive + ordering **(CRUDForge Spike Entity)** | — |
| **4. Life Planning** | `DailyPlan` + `CalendarEvent` + combined daily agenda | External calendar sync (iCal/Google Calendar) |
| **5. Tasks** | `Task` CRUD + subtasks (`parentTaskId`) + `complete` & `defer` actions | Recurring task auto-generation |
| **6. Goals** | `Goal` + `Milestone` CRUD + auto progress calculation | Goal templates |
| **7. Habits** | `Habit` + `HabitLog` (`COMPLETED`/`PARTIAL`/`SKIPPED_GENTLY`) + rolling consistency summary | `Routine` & `RoutineStep` templates |
| **8. Journaling** | `JournalEntry` CRUD + tags + pinning + search + curated prompts | Media/image attachments |
| **9. Mood Tracking** | `MoodCheckIn` CRUD + optional journal link + gentle trend summary | Advanced correlation insights |
| **10. Health & Fitness** | *(Deferred)* | `HealthMetricLog` + `ActivitySession` + health summary |
| **11. Personal Finance** | *(Deferred)* | `FinanceCategory` + `FinancialTransaction` + `SavingsGoal` + monthly summary |
| **12. Career & Education** | *(Deferred)* | `LearningItem` + `CareerMilestone` |
| **13. Reminders** | `Reminder` CRUD + `upcoming` (quiet-hours aware) + `snooze`/`dismiss` (in-app) | Capacitor native Push Notifications & device token management |
| **14. Dashboard** | `GET /api/dashboard/today` + `GET /api/dashboard/weekly-summary` (MVP modules) | Extended Health/Finance/Career widgets & monthly reviews |
| **15. Privacy & Data** | `DataExportRequest` (JSON/CSV) + `DataDeletionRequest` (soft-deleted purge & full account erasure) | Scheduled automated export retention cleanup job |
| **16. Offline & Sync** | **Schema prep only:** `version`, `last_modified_date`, `deleted_at` on all MVP entities | `SyncCheckpoint`, `GET /api/sync/pull`, `POST /api/sync/push`, Capacitor SQLite offline engine |

## 3. MVP Entity Count Summary

- **Existing Core Tables (Preserved):** `jhi_user`, `jhi_authority`, `jhi_user_authorities_jhi_authority` (2 entities)
- **New MVP Entities (12 entities):**
  1. `UserProfile` (`user_profiles`)
  2. `LifeArea` (`life_areas`)
  3. `CalendarEvent` (`calendar_events`)
  4. `DailyPlan` (`daily_plans`)
  5. `Task` (`tasks`)
  6. `Goal` (`goals`)
  7. `Milestone` (`milestones`)
  8. `Habit` (`habits`)
  9. `HabitLog` (`habit_logs`)
  10. `JournalEntry` (`journal_entries`)
  11. `MoodCheckIn` (`mood_check_ins`)
  12. `Reminder` (`reminders`)
  *(Plus 2 Privacy request entities: `DataExportRequest` and `DataDeletionRequest` → **14 new MVP tables total**.)*
- **Release 2 Entities (10 entities):** `Routine`, `RoutineStep`, `HealthMetricLog`, `ActivitySession`, `FinanceCategory`, `FinancialTransaction`, `SavingsGoal`, `LearningItem`, `CareerMilestone`, `SyncCheckpoint`.
