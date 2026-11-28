# Bloom — Prioritized Product Backlog

- **Project:** Bloom (`MS-Official/Bloom`)
- **Status:** Proposed Backlog — Ready for Product Owner Prioritization & Approval

| ID | Epic / Domain | Backlog Item | Priority | Release | Dependencies |
| --- | --- | --- | :---: | :---: | --- |
| **BL-01** | Platform (M0) | Create `src/common/` (`AuditableOwnedEntity`, `ErrorResponseDto`, pagination/sort allow-list, `HttpExceptionFilter`, upgraded `ValidationPipe`) | P0 | MVP | PO Approval (AD-1–AD-5) |
| **BL-02** | Platform (M0) | Fix `HeaderUtil` pagination bug, add CORS `exposedHeaders`, fix existing OpenAPI annotations, add `npm run openapi:export` | P0 | MVP | BL-01 |
| **BL-03** | Security (M0) | Add `helmet`, `@nestjs/throttler` (auth/export rate limits), protect `GET /api/users` (AD-5), fix `/management/info` profile, add CI workflow | P0 | MVP | BL-01 |
| **BL-04** | Life Areas (M1) | Implement `LifeAreasModule` (`LifeArea` entity, migration, CRUD + archive, unit & E2E tests) | P0 | MVP | BL-01, BL-02 |
| **BL-05** | CRUDForge (M1) | Execute Stage 1 CRUDForge compatibility spike using `LifeArea` (`life-area.jdl` → `--mode entity-only`), confirm AD-1/AD-2 adapters | P0 | MVP | BL-04 |
| **BL-06** | Profile (M1) | Implement `ProfileModule` (`UserProfile` entity, migration, auto-provision, timezone/quiet hours validation) | P0 | MVP | BL-04 |
| **BL-07** | Goals (M2) | Implement `GoalsModule` (`Goal`, `Milestone` entities, migration, transactional progress recalculation) | P1 | MVP | BL-04 |
| **BL-08** | Tasks (M2) | Implement `TasksModule` (`Task` entity, migration, subtasks depth `<= 2`, `complete` & `defer` actions) | P1 | MVP | BL-04, BL-07 |
| **BL-09** | Habits (M3) | Implement `HabitsModule` (`Habit`, `HabitLog` entities, migration, non-punitive statuses, rolling consistency summary) | P1 | MVP | BL-04 |
| **BL-10** | Planning (M2) | Implement `PlanningModule` (`CalendarEvent`, `DailyPlan` entities, migration, `/api/planning/agenda` combined endpoint) | P1 | MVP | BL-04, BL-08, BL-09 |
| **BL-11** | Journaling (M3) | Implement `JournalModule` (`JournalEntry` entity, migration, search/tags/pinning, curated prompts, zero-log sensitivity check) | P1 | MVP | BL-04 |
| **BL-12** | Wellbeing (M3) | Implement `WellbeingModule` (`MoodCheckIn` entity, migration, optional journal link, `/trends` aggregation) | P1 | MVP | BL-11 |
| **BL-13** | Reminders (M3) | Implement `RemindersModule` (`Reminder` entity, migration, quiet-hours-aware `/upcoming`, `snooze`/`dismiss`, orphan cancellation) | P1 | MVP | BL-06, BL-08, BL-09, BL-10 |
| **BL-14** | Dashboard (M4) | Implement `DashboardModule` (`/api/dashboard/today`, `/api/dashboard/weekly-summary`, `< 300ms` p95 verification) | P1 | MVP | BL-06–BL-13 |
| **BL-15** | Privacy (M4) | Implement `PrivacyModule` (`DataExportRequest` JSON/CSV, `DataDeletionRequest` soft-deleted purge & full account erasure) | P1 | MVP | BL-04–BL-13 |
| **BL-16** | MVP Freeze (M4) | Export frozen MVP `openapi.json` & companion `.jdl` schemas; full security/migration/E2E sign-off | P1 | MVP | BL-14, BL-15 |
| **BL-17** | Routines (M6) | Add `Routine` & `RoutineStep` to `HabitsModule` | P2 | R2 | BL-09 |
| **BL-18** | Health (M6) | Implement `HealthModule` (`HealthMetricLog`, `ActivitySession`, `/summary`) | P2 | R2 | BL-01 |
| **BL-19** | Finance (M6) | Implement `FinanceModule` (`FinanceCategory`, `FinancialTransaction`, `SavingsGoal`, `/summary`) | P2 | R2 | BL-04 |
| **BL-20** | Career (M6) | Implement `CareerModule` (`LearningItem`, `CareerMilestone`) | P2 | R2 | BL-07 |
| **BL-21** | Sync (M7) | Implement `SyncModule` (`SyncCheckpoint`, `/sync/pull`, `/sync/push` optimistic version conflict resolution) | P2 | R2 | BL-16–BL-20 |
| **BL-22** | Auth & Push (M7) | Complete email-verified account activation, password reset, and Capacitor Push Notification delivery | P2 | R2 | BL-13 |
