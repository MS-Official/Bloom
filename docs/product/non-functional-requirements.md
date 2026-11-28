# Bloom — Non-Functional Requirements (NFRs)

- **Project:** Bloom (`MS-Official/Bloom`)
- **Scope:** Security, Privacy, Performance, Reliability, Maintainability, and Compatibility standards for the NestJS + PostgreSQL backend.

---

## 1. Security & Privacy (NFR-SEC)
- **NFR-SEC-01 (Private by Default):** Every user-owned entity query (`SELECT`, `UPDATE`, `DELETE`) MUST include `owner_id = currentUser.id` unless explicitly executed by an authorized admin endpoint. Cross-user access attempts return `404 Not Found` (preventing ID enumeration).
- **NFR-SEC-02 (Zero Hardcoded Secrets):** All JWT secrets, DB passwords, and external keys are loaded exclusively from environment variables with fail-fast startup validation (`getJwtSecret()`).
- **NFR-SEC-03 (Sensitive Data Handling):** Journal entries, mood/mental wellbeing notes, health metrics, and financial transactions are classified as **High-Sensitivity Personal Data**. They MUST NEVER be logged in application logs (`LoggingInterceptor` logs method/URL only, never request/response bodies), error messages, or analytics telemetry.
- **NFR-SEC-04 (Transport & Storage Protection):** Enforce TLS 1.2+ in production; PostgreSQL storage volume encrypted at rest at the infrastructure level; passwords hashed with `bcrypt` (`>= 10` rounds); `helmet` headers and rate limiting (`@nestjs/throttler`) enabled on auth and export endpoints.
- **NFR-SEC-05 (Dependency Hygiene):** `npm audit --omit=dev` MUST report `0` Critical/High production vulnerabilities in CI before release.
- **NFR-SEC-06 (Input Hardening):** Strict `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, parameterized TypeORM queries only (no raw SQL interpolation), allow-listed sort columns, and capped page sizes (`size <= 100`).

## 2. Performance & Scalability (NFR-PERF)
- **NFR-PERF-01 (API Latency):** Standard CRUD endpoints (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) shall respond within `< 150ms` p95; Dashboard aggregation endpoints within `< 300ms` p95 under normal load (`<= 100k` rows per table).
- **NFR-PERF-02 (Indexing):** Every foreign key, `owner_id`, `deleted_at`, and primary filter/sort column shall have a dedicated B-tree or partial composite index (`WHERE deleted_at IS NULL`).
- **NFR-PERF-03 (N+1 Prevention):** Eager loading on TypeORM relations is prohibited; list endpoints fetch flat or explicitly joined projections in bounded queries.
- **NFR-PERF-04 (Payload Bounds):** Paginated collections default to `size=20` and enforce `max=100`; text fields enforce explicit `maxLength` bounds.

## 3. Reliability & Data Integrity (NFR-REL)
- **NFR-REL-01 (ACID Transactions):** Multi-entity mutations (e.g., completing a milestone + updating goal progress, batch sync push, account erasure) MUST run inside TypeORM database transactions.
- **NFR-REL-02 (Deterministic Migrations):** All schema changes use versioned, reversible TypeORM migrations (`up` & `down`) with `synchronize: false` in `dev` and `prod`.
- **NFR-REL-03 (Data Durability):** Docker and production PostgreSQL use named persistent volumes and automated daily `pg_dump` / point-in-time recovery backups.
- **NFR-REL-04 (Optimistic Concurrency):** Sync-eligible entities maintain an integer `version` column (`@VersionColumn()`) to detect stale concurrent writes across devices.

## 4. Maintainability & Testability (NFR-MAINT)
- **NFR-MAINT-01 (Modular Monolith Discipline):** Zero cross-module repository imports; inter-module interaction strictly through exported NestJS services.
- **NFR-MAINT-02 (Automated Testing):** Every business module ships with Jest unit tests (service business rules, ownership checks, mappers) and Supertest E2E tests (auth, ownership isolation, validation errors, CRUD lifecycle) achieving `>= 85%` line coverage.
- **NFR-MAINT-03 (OpenAPI & Schema Parity):** `/api/v2/api-docs-json` and exported `openapi.json` remain 100% in sync with controllers/DTOs and pass OpenAPI 3.0 validation in CI.

## 5. Compatibility & Portability (NFR-COMP)
- **NFR-COMP-01 (Timezones & Dates):** All timestamps stored as PostgreSQL `timestamptz` (UTC) and serialized as ISO-8601 strings; calendar dates (`planDate`, `logDate`, `entryDate`, `transactionDate`) stored as PostgreSQL `date` (`YYYY-MM-DD`) to prevent timezone-shift bugs across travel/DST.
- **NFR-COMP-02 (Mobile & Offline Readiness):** Responses are lightweight JSON, deterministic, and compatible with Ionic Angular + Capacitor HTTP clients and CRUDForge generation conventions.
