# Bloom — Product Requirements Document (PRD)

- **Product:** Bloom (`MS-Official/Bloom`)
- **Version:** 1.0 (Proposed — Pending Product Owner Approval)
- **Architecture:** Modular Monolith (NestJS 12, TypeScript, TypeORM 1.1, PostgreSQL 18, JWT, OpenAPI 3.0)
- **Planned Frontend:** Ionic Angular + Capacitor (Web/iOS/Android), assisted by CRUDForge

---

## 1. Executive Summary

This PRD defines the complete proposed product scope for **Bloom** across **16 domains**. Every domain adheres to Bloom's gentle, low-pressure, privacy-first principles and maps directly to the database design ([database-design.md](../database/database-design.md)), API contract ([api-endpoint-catalogue.md](../api/api-endpoint-catalogue.md)), and phased release roadmap ([release-roadmap.md](./release-roadmap.md)).

## 2. Proposed Architectural Baseline (Adopted for Planning)

| Decision | Baseline | Status |
| --- | --- | --- |
| **AD-1** | UUID primary keys for new business entities; preserve `jhi_user.id` (`SERIAL`) & `jhi_authority.name` | **Flagged for PO review** — `@team-codeme/crud-forge@1.0.3` hardcodes `id: number` (see [crudforge-verification-plan.md](../architecture/crudforge-verification-plan.md)) |
| **AD-2** | Prefer JSON envelope pagination, subject to CRUDForge verification | **Flagged for PO review** — `@team-codeme/crud-forge@1.0.3` expects raw array + `X-Total-Count` header |
| **AD-3** | Structured field-level validation errors via `ErrorResponseDto` | Adopted |
| **AD-4** | Soft deletion (`deleted_at`) for user-owned records + explicit permanent deletion/retention policies | Adopted |
| **AD-5** | Authenticate & restrict user info endpoints (`GET /api/users`) with minimal DTOs | Adopted |

## 3. Proposed Product Domains Overview

| # | Domain | Release Tier | Core Purpose |
| --- | --- | --- | --- |
| 1 | Identity & Access Management | MVP (Existing Core) | Registration, JWT login, roles, password management |
| 2 | User Profile & Preferences | MVP | Timezone, locale, gentle mode, quiet hours, notification preferences |
| 3 | Personal Life Areas | MVP (Spike Entity) | High-level life pillars (Health, Work, Home, Growth) organizing all modules |
| 4 | Life Planning & Calendar | MVP | Flexible daily plans, energy-aware focus, calendar events |
| 5 | Task & Productivity Management | MVP | Manageable tasks, subtasks, effort levels, gentle deferral |
| 6 | Goals & Milestones | MVP | Values-aligned goals with non-punitive milestones & progress |
| 7 | Habits & Routines | MVP (Habits) / R2 (Routines) | Flexible habits with partial/gentle-skip logging; morning/evening routines |
| 8 | Personal Journaling & Gratitude | MVP | Private freeform, gratitude, and prompted journal entries |
| 9 | Mental Wellbeing & Mood Tracking | MVP | Low-friction mood, energy, and stress check-ins with emotion tags |
| 10 | Health & Fitness | Release 2 | Gentle health metrics (sleep, hydration, steps) and activity sessions |
| 11 | Personal Finance | Release 2 | Private budgets, income/expense tracking, and savings goals |
| 12 | Career & Education | Release 2 | Learning items (courses, books, skills) and career milestones |
| 13 | Reminders & Notifications | MVP (In-App) / R2 (Push) | Opt-in, quiet-hour-aware reminders linked to tasks/events/habits |
| 14 | Dashboard & Personal Analytics | MVP (Core) / R2 (Extended) | Calm daily overview and non-punitive rolling trend summaries |
| 15 | Privacy & Data Management | MVP | Full JSON/CSV data export and permanent account/data deletion |
| 16 | Offline Support & Cross-Device Sync | Release 2 (Metadata in MVP) | Delta sync, optimistic versioning, conflict resolution across devices |

## 4. Core User Workflows

1. **Gentle Onboarding:** Register → authenticate (JWT) → configure timezone, quiet hours, and initial `LifeArea` pillars.
2. **Morning Check-In:** View Dashboard → log optional `MoodCheckIn` → set `DailyPlan` energy expectation & top focus → review today's manageable `Task`s and `CalendarEvent`s.
3. **Flexible Execution:** Complete or gently defer tasks; log `HabitLog` as `COMPLETED`, `PARTIAL`, or `SKIPPED_GENTLY` without streak penalties; snooze or dismiss optional `Reminder`s.
4. **Evening Reflection:** Write a `JournalEntry` (freeform or gratitude) → link optional mood check-in → review calm weekly consistency.
5. **Holistic Life Tracking (R2):** Log `HealthMetricLog` / `ActivitySession`, track `FinancialTransaction` & `SavingsGoal`, update `LearningItem` progress, and sync seamlessly offline across mobile and web devices.
6. **Data Sovereignty:** Request full personal `DataExportRequest` or initiate `DataDeletionRequest` (soft-deleted purge or full account erasure).

## 5. Out of Scope (Explicit Exclusions)

- Social feeds, public profiles, follower graphs, or competitive leaderboards.
- Mandatory streak penalties or gamified point/XP systems.
- Direct banking aggregation (Plaid/Open Banking) or clinical/medical diagnosis features.
- Microservices decomposition or multi-tenant enterprise organization management.

## 6. Success Metrics (Backend & Product Readiness)

- **Security:** `0` production `npm audit` vulnerabilities; 100% of user-owned endpoints enforce `owner_id` isolation in service + DB queries.
- **Reliability:** Deterministic, reversible PostgreSQL migrations; `>= 85%` backend unit + E2E test coverage on new modules.
- **API & Frontend Readiness:** 100% OpenAPI 3.0 compliance and verified CRUDForge compatibility spike before scaling to all modules.
