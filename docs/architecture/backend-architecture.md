# Bloom — Modular Monolith Backend Architecture

- **Project:** Bloom (`MS-Official/Bloom`)
- **Phase:** Phase 3 — Backend Architecture and Requirements Planning
- **Architectural Style:** Modular Monolith (single NestJS deployable, single PostgreSQL database, clear domain module boundaries)
- **Constraint Alignment:** Preserves NestJS + TypeScript + TypeORM + PostgreSQL + JWT + Swagger/OpenAPI; no microservices; preserves existing authentication compatibility.

---

## 1. Architectural Vision

Bloom will adopt a **backend-first Modular Monolith** architecture inside `backend/server/src/`. Each business domain lives in a self-contained vertical feature module with explicit public service exports and zero cross-module repository leakage. This gives fast iteration, atomic PostgreSQL transactions, clean OpenAPI generation for CRUDForge, and future extractability if any bounded context ever requires scaling independently.

```mermaid
flowchart TD
    Client["Future CRUDForge Frontend / API Clients"] --> API["NestJS HTTP Layer (CORS, Helmet, ValidationPipe, ExceptionFilter)"]
    API --> Swagger["Swagger / OpenAPI 3.0 (/api/v2/api-docs & -json)"]
    API --> AuthCore["Core Platform: Auth & User Modules (Existing JHipster Core)"]
    API --> BizA["Business Module A (src/modules/<domain-a>/)"]
    API --> BizB["Business Module B (src/modules/<domain-b>/)"]
    BizA --> Shared["Shared Kernel (src/common/ — BaseEntity, Pagination, Filters, Ownership Guards)"]
    BizB --> Shared
    AuthCore --> Shared
    BizA -. "Public Service Interface Only" .-> BizB
    AuthCore --> DB[("PostgreSQL 18 (TypeORM + Explicit Migrations)")]
    BizA --> DB
    BizB --> DB
```

---

## 2. Proposed Directory Structure

Preserve the existing JHipster core paths so existing imports, tests, and authentication remain unbroken, while placing all **new shared infrastructure** under `src/common/` and all **new business domains** under `src/modules/<module-name>/`:

```text
backend/server/src/
├── main.ts                          # Bootstrap, global pipes, filters, CORS, Swagger
├── app.module.ts                    # Root module wiring Core + Business modules
├── config.ts                        # Environment + YAML configuration
├── orm.config.ts                    # TypeORM DataSource options
├── swagger.ts                       # OpenAPI DocumentBuilder configuration
├── config/                          # application*.yml
├── migrations/                      # All timestamped TypeORM schema migrations
│
├── common/                          # NEW: Shared cross-cutting building blocks
│   ├── dto/                         # PageQueryDto, PaginatedResponseDto, ErrorResponseDto
│   ├── entities/                    # AuditableEntity / OwnedEntity base classes
│   ├── filters/                     # Global HttpExceptionFilter (standardized error payload)
│   ├── guards/                      # Ownership / policy helpers
│   ├── interceptors/                # Logging, serialization helpers
│   └── utils/                       # Sort allow-list builder, query filter helpers
│
├── security/                        # EXISTING: AuthGuard, RolesGuard, JwtStrategy, @AuthUser, @Roles
├── domain/                          # EXISTING: User, Authority, BaseEntity, Pagination (frozen core)
├── module/                          # EXISTING: AuthModule, UserModule (frozen core)
├── service/                         # EXISTING: AuthService, UserService, core DTOs/mappers
├── web/rest/                        # EXISTING: Account, UserJWT, PublicUser, User, Management controllers
│
└── modules/                         # NEW: Vertical business feature modules (one folder per bounded context)
    └── <feature-name>/
        ├── <feature>.module.ts      # NestJS module (imports, controllers, providers, exports)
        ├── entities/                # TypeORM entities owned exclusively by this module
        ├── dto/                     # Create/Update/Response/Query DTOs with class-validator + @ApiProperty
        ├── mappers/                 # Explicit entity <-> DTO mapping functions
        ├── controllers/             # CRUD controller + optional custom workflow controller
        ├── services/                # Business logic, ownership enforcement, transaction orchestration
        └── __tests__/               # Unit tests for services & mappers
```

---

## 3. Layer Responsibilities & Boundaries

| Layer | Responsibility | Strictly Prohibited |
| --- | --- | --- |
| **Controller** | HTTP routing, Swagger decorators, `@UseGuards`, DTO parsing/validation, extracting `@AuthUser()`, delegating to Service | Direct `Repository` access, raw SQL, business rule branching |
| **Service** | Business rules, authorization/ownership enforcement, cross-entity transactions (`DataSource.transaction`), calling other modules' exported services | Express `Request`/`Response` objects, HTTP status formatting |
| **Entity / Repository** | TypeORM schema mapping, database constraints, indexes, typed queries | Business workflow side effects, password/token logic |
| **DTO & Mapper** | Strict input validation (`class-validator`), OpenAPI schema metadata (`@ApiProperty`), explicit response projection (never returning raw entities) | Database queries |

### Cross-Module Communication Rules
- **Allowed:** Module A imports `ModuleB` and injects `ModuleBService` (only services explicitly listed in `ModuleB`'s `exports`).
- **Disallowed:** Module A injecting `Repository<EntityFromModuleB>` directly.
- **Circular Dependencies:** Avoid via shared read-only abstractions or domain events (`@nestjs/event-emitter` if needed later) rather than `forwardRef()`.

---

## 4. Platform & Cross-Cutting Architecture

### 4.1 Security & Request Pipeline
1. **HTTP Hardening:** `x-powered-by` disabled (done), env-driven CORS (done), planned addition of `helmet` and `@nestjs/throttler` (rate limiting on auth/public endpoints).
2. **Validation:** Global `ValidationPipe` upgraded (after PO approval) to enable `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, and structured field-level error reporting.
3. **Exception Handling:** Global `HttpExceptionFilter` returning a consistent JSON error contract across all modules (including validation, auth, not-found, conflict, and unexpected 500 errors without leaking stack traces in `prod`).
4. **Authentication & Ownership:** Reuse existing `AuthGuard` + `RolesGuard` + `@AuthUser()` decorator. All business endpoints require `AuthGuard` by default unless explicitly designated public.

### 4.2 Database & Migration Strategy
- **Single PostgreSQL database** with strict foreign keys, unique constraints, and indexes on foreign keys, ownership columns (`ownerId` / `userId`), and frequently filtered/sorted columns.
- **Migrations:** `CreateTables` stays untouched for existing environments; every new business module adds explicit, versioned, reversible TypeORM migrations (`up` and `down`) generated/authored against `ormconfig.ts`. `synchronize` remains `false` in `dev` and `prod`.

### 4.3 OpenAPI-First Contract Generation
- `@nestjs/swagger` serves as the single source of truth for API documentation and future CRUDForge frontend generation.
- Add a build-time script (e.g., `npm run openapi:export`) to emit a deterministic `openapi.json` artifact from `SwaggerModule.createDocument()` without requiring a running database, enabling CI contract checks and direct CRUDForge ingestion.

---

## 5. Decisions Requiring Product Owner Approval

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| **AD-1** | **Primary key strategy for new business entities** | (A) Auto-increment `bigint`/`int` (matches `jhi_user.id`) vs. (B) `UUID` (`uuid` v4/v7) | **Option B (`UUID`)** for new business entities (prevents enumeration, safe for client/distributed generation) while keeping `jhi_user.id` as integer for compatibility — *confirm CRUDForge UUID support*. |
| **AD-2** | **Pagination response contract** | (A) JHipster raw array + `X-Total-Count`/`Link` headers vs. (B) JSON envelope `{ data, meta: { page, size, total, totalPages } }` | **Option B** for all new business modules (cleaner OpenAPI typing and standard for most frontend generators), keeping existing JHipster user endpoints backward-compatible — *confirm against CRUDForge spec*. |
| **AD-3** | **Validation error format** | (A) Keep generic `'Validation error'` string vs. (B) Return structured field-level errors (`details: [{ field, constraints }]`) | **Option B** (essential for CRUDForge form field error display). |
| **AD-4** | **Soft delete vs. hard delete** | (A) Hard `DELETE` vs. (B) Soft delete (`deletedAt` via `@DeleteDateColumn`) | **Option B** for core user-owned business records; hard delete for join/ephemeral records. |
| **AD-5** | **Public user endpoint (`GET /api/users`)** | (A) Keep public (JHipster default) vs. (B) Require `AuthGuard` or restrict returned fields to `{ id, login }` | **Option B** (reduces PII/email exposure). |
