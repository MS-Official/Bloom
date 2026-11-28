# Bloom — Domain Architecture

- **Project:** Bloom (`MS-Official/Bloom`)
- **Style:** Modular Monolith inside `backend/server/src/modules/`
- **Bounded Context Grouping:** 16 product domains organized into 4 cohesive architectural tiers.

```mermaid
flowchart TB
    subgraph Platform["Tier 1: Core Platform & Shared Kernel"]
        IAM["1. IAM (AuthModule / UserModule — Existing)"]
        Common["src/common/ (AuditableOwnedEntity, Pagination, Errors, Ownership)"]
        Profile["2. ProfileModule"]
        Areas["3. LifeAreasModule"]
    end

    subgraph Daily["Tier 2: MVP Daily Life & Wellbeing"]
        Plan["4. PlanningModule"]
        Tasks["5. TasksModule"]
        Goals["6. GoalsModule"]
        Habits["7. HabitsModule"]
        Journal["8. JournalModule"]
        Mood["9. WellbeingModule"]
        Reminders["13. RemindersModule"]
    end

    subgraph Holistic["Tier 3: Release 2 Holistic Modules"]
        Health["10. HealthModule"]
        Finance["11. FinanceModule"]
        Career["12. CareerModule"]
    end

    subgraph CrossCutting["Tier 4: Aggregation, Sovereignty & Sync"]
        Dash["14. DashboardModule (Read-Only)"]
        Privacy["15. PrivacyModule (Export & Erasure)"]
        Sync["16. SyncModule (Offline Delta Sync — R2)"]
    end

    Daily --> Platform
    Holistic --> Platform
    CrossCutting --> Daily
    CrossCutting --> Holistic
    CrossCutting --> Platform
```

---

## Domain Boundary Contracts

1. **Strict Ownership of Tables:** Each NestJS module owns its TypeORM entities exclusively (`TypeOrmModule.forFeature([...])`). No module may inject another module's `Repository`.
2. **Public Service Facades:** Cross-module reads/validations occur only through exported service methods (e.g., `LifeAreasService.assertOwnedByUser(id, ownerId)`, `TasksService.findScheduledForDate(ownerId, date)`).
3. **No Circular Module Imports:** Dependency flow is strictly acyclic (DAG): `Platform` ← `Daily` / `Holistic` ← `CrossCutting`.
4. **Uniform Security Enforcement:** Every controller under `src/modules/` applies `@UseGuards(AuthGuard, RolesGuard)` and `@ApiBearerAuth()` at the class level and extracts `currentUser` via `@AuthUser()`.
