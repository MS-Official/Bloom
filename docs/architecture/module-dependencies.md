# Bloom — Module Dependencies & Implementation Graph

- **Project:** Bloom (`MS-Official/Bloom`)
- **Rule:** Strictly acyclic dependency graph (DAG). Modules interact only through exported NestJS services.

```mermaid
flowchart TD
    IAM["1. IAM (Auth & User Core)"]
    Common["0. Common Shared Kernel"]

    Areas["3. LifeAreasModule"] --> IAM
    Areas --> Common
    Profile["2. ProfileModule"] --> IAM
    Profile --> Areas

    Goals["6. GoalsModule"] --> Areas
    Tasks["5. TasksModule"] --> Areas
    Tasks --> Goals
    Habits["7. HabitsModule"] --> Areas
    Planning["4. PlanningModule"] --> Areas
    Planning --> Tasks
    Planning --> Habits

    Journal["8. JournalModule"] --> Areas
    Wellbeing["9. WellbeingModule"] --> Journal
    Reminders["13. RemindersModule"] --> Profile
    Reminders --> Tasks
    Reminders --> Planning
    Reminders --> Habits

    Health["10. HealthModule (R2)"] --> Common
    Finance["11. FinanceModule (R2)"] --> Areas
    Career["12. CareerModule (R2)"] --> Goals

    Dashboard["14. DashboardModule"] --> Profile
    Dashboard --> Planning
    Dashboard --> Tasks
    Dashboard --> Goals
    Dashboard --> Habits
    Dashboard --> Wellbeing
    Dashboard --> Reminders

    Privacy["15. PrivacyModule"] --> IAM
    Privacy -. "Reads/Purges All Data Modules" .-> Dashboard

    Sync["16. SyncModule (R2)"] --> IAM
    Sync -. "Delta Pull/Push All Sync Modules" .-> Common
```

---

## Module Dependency Table

| Module | Direct Module Dependencies | Build Wave |
| --- | --- | --- |
| `CommonModule` (`src/common/`) | None | Wave 0 (M0) |
| `LifeAreasModule` | `AuthModule`, `CommonModule` | Wave 1 (M1 — Spike) |
| `ProfileModule` | `AuthModule`, `LifeAreasModule` | Wave 1 (M1) |
| `GoalsModule` | `LifeAreasModule` | Wave 2 (M2) |
| `TasksModule` | `LifeAreasModule`, `GoalsModule` | Wave 2 (M2) |
| `HabitsModule` | `LifeAreasModule` | Wave 2 (M2) |
| `PlanningModule` | `LifeAreasModule`, `TasksModule`, `HabitsModule` | Wave 2 (M2) |
| `JournalModule` | `LifeAreasModule` | Wave 3 (M3) |
| `WellbeingModule` | `JournalModule` | Wave 3 (M3) |
| `RemindersModule` | `ProfileModule`, `TasksModule`, `PlanningModule`, `HabitsModule` | Wave 3 (M3) |
| `DashboardModule` | `Profile`, `Planning`, `Tasks`, `Goals`, `Habits`, `Wellbeing`, `Reminders` | Wave 4 (M4) |
| `PrivacyModule` | `AuthModule` + all data modules (export/purge registry) | Wave 4 (M4) |
| `HealthModule`, `FinanceModule`, `CareerModule` | `CommonModule`, `LifeAreasModule`, `GoalsModule` | Wave 5 (M6 — R2) |
| `SyncModule` | `AuthModule` + sync-eligible module registry | Wave 6 (M7 — R2) |
