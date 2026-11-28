# Bloom — Release Roadmap

- **Project:** Bloom (`MS-Official/Bloom`)
- **Strategy:** Backend-first Modular Monolith → CRUDForge compatibility spike → MVP API freeze → Ionic Angular + Capacitor frontend generation → Release 2 expansion.

```mermaid
flowchart LR
    M0["M0: Platform & Contract Foundation"] --> M1["M1: LifeArea Reference & CRUDForge Spike"]
    M1 --> M2["M2: Core Planning, Tasks & Goals"]
    M2 --> M3["M3: Habits, Journaling, Mood & Reminders"]
    M3 --> M4["M4: Gentle Dashboard, Privacy & MVP Freeze"]
    M4 --> M5["M5: Ionic Angular + Capacitor MVP Frontend"]
    M5 --> M6["M6: Release 2 Domains (Routines, Health, Finance, Career)"]
    M6 --> M7["M7: Release 2 Offline Sync & Push Delivery"]
```

---

## Milestone Overview

| Milestone | Scope | Exit Criteria |
| --- | --- | --- |
| **M0 — Platform Foundation** | `src/common/` (`AuditableOwnedEntity`, `ErrorResponseDto`, pagination/sort utils, `HttpExceptionFilter`), `ValidationPipe` upgrade, `HeaderUtil` pagination fix, CORS `exposedHeaders`, `helmet`, `@nestjs/throttler`, AD-5 (`GET /api/users`), `openapi:export` script, CI pipeline | All existing tests pass; `npm audit --omit=dev` = 0; `openapi.json` exported cleanly in CI |
| **M1 — Reference Entity & CRUDForge Spike** | `ProfileModule` (`UserProfile`) + `LifeAreasModule` (`LifeArea`) + matching `.jdl`/`.gdl` schema + CRUDForge dry-run test | `LifeArea` CRUD + ownership E2E tests pass; CRUDForge compatibility (AD-1/AD-2/VQ-1–VQ-8) verified empirically |
| **M2 — Planning, Tasks & Goals** | `PlanningModule` (`CalendarEvent`, `DailyPlan`), `TasksModule` (`Task` + subtasks + `complete`/`defer`), `GoalsModule` (`Goal`, `Milestone` + progress recalculation) | Reversible PostgreSQL migrations verified on clean DB; `>= 85%` coverage |
| **M3 — Habits, Journaling, Mood & Reminders** | `HabitsModule` (`Habit`, `HabitLog`), `JournalModule` (`JournalEntry` + prompts), `WellbeingModule` (`MoodCheckIn` + trends), `RemindersModule` (`Reminder` + quiet hours + `snooze`/`dismiss`) | Sensitive-data log redaction verified; quiet-hours filtering tested; zero streak penalties |
| **M4 — Dashboard, Privacy & MVP Backend Freeze** | `DashboardModule` (`/today`, `/weekly-summary`), `PrivacyModule` (`DataExportRequest`, `DataDeletionRequest`), OpenAPI 3.0 & JDL/GDL contract freeze | Full MVP backend E2E suite green; `< 300ms` p95 dashboard latency; MVP OpenAPI frozen |
| **M5 — MVP Frontend (Ionic Angular + Capacitor)** | Generate entity models/services via CRUDForge (`--mode entity-only`, `auth.provider: none`); build gentle Ionic Angular UI + Capacitor Web/iOS/Android wrapper | End-to-end MVP user flows working against live NestJS backend |
| **M6 — Release 2 Holistic Domains** | `Routines` (`Routine`, `RoutineStep`), `HealthModule` (`HealthMetricLog`, `ActivitySession`), `FinanceModule` (`FinanceCategory`, `FinancialTransaction`, `SavingsGoal`), `CareerModule` (`LearningItem`, `CareerMilestone`), extended Dashboard widgets | All R2 migrations reversible; financial `numeric(12,2)` precision tested; E2E coverage `>= 85%` |
| **M7 — Offline Sync & Push Delivery** | `SyncModule` (`SyncCheckpoint`, `/sync/pull`, `/sync/push` with optimistic `version` conflicts), Capacitor SQLite offline store, Push Notifications, email-verified account activation & password reset | Offline edit + conflict resolution E2E tested across simulated dual devices |
