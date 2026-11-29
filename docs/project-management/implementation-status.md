# Bloom — Implementation Status

- **Last Updated:** 29 November 2026
- **Integration Branch (`development`):** `cf9a7059393b7f7363933ecf0af93177597a9727` (post-merge CI run `46235281915` — **SUCCESS**)
- **Production Branch (`main`):** `06c70a4` (protected; untouched)

| Phase / Wave | Scope | Status | PR / Issue |
| --- | --- | :---: | --- |
| **Issue #1** | Security baseline, TypeORM `TransactionNotStartedError` fix, Docker Postgres hardening, CI | **Done** | PR #10 (`0c3b885`), Issue #1 Closed |
| **Stage 0A** | `ErrorResponseDto`, `HttpExceptionFilter`, strict `ValidationPipe`, ADR-005 `GET /api/users`, CORS `exposedHeaders`, hidden HTTP 500 stubs, unmocked guard E2E tests | **Done** | PR #11 (`782b1f1`) |
| **Stage 0B** | `HeaderUtil` pagination fix, ADR-002 JSON envelope + sort allow-list, ADR-001 numeric `AuditableOwnedEntity`, `ownership.util.ts`, `openapi:export`, PostgreSQL 18.6 migration CI | **Done** | PR #12 (`309c01e`) |
| **Stage 0 Docs** | Approved ADRs + Stage 0 handover docs | **Done** | PR #13 (`8696b81`) |
| **Wave 1 (`LifeArea`)** | `backend/jdl/Bloom.jdl`, `LifeAreasModule` reference standard (`UPDATE ... RETURNING`, mandatory `version` `[1..2147483647]`, overflow guard), reversible migration, JDL extraction/validation scripts, isolated Linux NHipster 4.2.0 & CRUDForge 1.0.3 client contract E2E, OpenAPI drift check | **Done (Merged)** | PR #14 (merged `cf9a705`, reviewed SHA `9760605`), Issue #3 Closed |
| **Wave 2 (`UserProfile`)** | Singleton `UserProfile` module (`GET`/`PUT`/`PATCH /api/profile`), lazy provisioning, quiet-hours merged validation, transactional `defaultLifeAreaId` cleanup, reversible migration, PostgreSQL concurrency/boundary tests, CRUDForge singleton client contract | **In Review (PR Open)** | Issue #16 (`feature/user-profile`) |
| **Wave 3+ (Remaining 12 MVP)** | `Goal`, `Milestone`, `Task`, `Habit`, `HabitLog`, `DailyPlan`, `CalendarEvent`, `JournalEntry`, `MoodCheckIn`, `Reminder`, `DataExportRequest`, `DataDeletionRequest` + `DashboardModule` | **Backlog** | Issues #2, #4, #5, #7 |
| **Release 2 & Frontend** | 10 Release 2 entities + Ionic Angular/Capacitor frontend | **Backlog** | Issues #6, #8 |
