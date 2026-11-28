# Bloom — Milestone Plan

- **Project:** Bloom (`MS-Official/Bloom`)
- **Branching Model:** Feature branches (`feat/<issue>-<slug>`, `fix/<issue>-<slug>`) → PR into `development` → release merge to `main`.

| Milestone | Target Phase | Backlog Items | Key Deliverables | Verification Gate |
| --- | --- | --- | --- | --- |
| **M0: Platform & Contract Foundation** | Phase 5A | BL-01, BL-02, BL-03 | `src/common/`, global error filter, upgraded `ValidationPipe`, `helmet`, throttling, AD-5, `openapi:export`, CI | Unit + E2E green; `npm audit --omit=dev` = 0 |
| **M1: LifeArea Reference & CRUDForge Spike** | Phase 5B | BL-04, BL-05, BL-06 | `LifeAreasModule`, `ProfileModule`, `life-area.jdl`, CRUDForge dry-run spike report | Spike validates AD-1/AD-2/VQ-1–VQ-8 with zero unknowns |
| **M2: Core Planning, Tasks & Goals** | Phase 5C | BL-07, BL-08, BL-10 | `GoalsModule`, `TasksModule`, `PlanningModule` + migrations | Clean PostgreSQL migration & rollback + `>= 85%` coverage |
| **M3: Habits, Journal, Mood & Reminders** | Phase 5D | BL-09, BL-11, BL-12, BL-13 | `HabitsModule`, `JournalModule`, `WellbeingModule`, `RemindersModule` | Sensitive data log audit + quiet-hours E2E tests |
| **M4: Dashboard, Privacy & MVP Freeze** | Phase 5E | BL-14, BL-15, BL-16 | `DashboardModule`, `PrivacyModule`, frozen MVP `openapi.json` & `.jdl` | Full MVP E2E green; p95 `< 300ms`; PO sign-off |
| **M5: MVP Frontend (Ionic Angular + Capacitor)** | Phase 6 | *(Frontend)* | CRUDForge entity models/services + gentle Ionic Angular UI + Capacitor build | End-to-end user acceptance testing |
| **M6: Release 2 Holistic Domains** | Phase 7A | BL-17, BL-18, BL-19, BL-20 | `Routines`, `HealthModule`, `FinanceModule`, `CareerModule` + extended Dashboard | Clean migrations + financial precision & E2E tests |
| **M7: Offline Sync, Push & Auth Completion** | Phase 7B | BL-21, BL-22 | `SyncModule`, Capacitor SQLite offline sync, Push delivery, account activation/reset | Dual-device offline conflict E2E tests green |
