# Bloom — Entity Generation & Integration Guide

- **Master JDL:** `backend/jdl/Bloom.jdl` (single source of truth; never duplicate)
- **Backend Generator:** Global `generator-jhipster-nodejs@4.2.0` (`nhipster`) — **never** install into `backend/package.json`
- **Frontend Generator:** Global `@team-codeme/crud-forge@1.0.3` (`crudforge`)

---

## Step 1 — Isolated NHipster Generation (Outside `backend/`)

```bash
rm -rf /tmp/bloom-nhipster-gen && mkdir -p /tmp/bloom-nhipster-gen/server/src
cp backend/.yo-rc.json /tmp/bloom-nhipster-gen/.yo-rc.json
cp backend/server/src/orm.config.ts /tmp/bloom-nhipster-gen/server/src/orm.config.ts
cp backend/server/src/app.module.ts /tmp/bloom-nhipster-gen/server/src/app.module.ts
# Place single-entity JDL slice extracted from backend/jdl/Bloom.jdl into /tmp/bloom-nhipster-gen/entity.jdl
cd /tmp/bloom-nhipster-gen
node /opt/homebrew/bin/nhipster jdl entity.jdl --skip-install --skip-git --skip-client --force
```

> **Note:** Invoke via `node /opt/homebrew/bin/nhipster` (Node 24.x) to avoid Homebrew Node 26 `libsimdjson` issues if present.

## Step 2 — Mandatory Hardening Checklist When Integrating Into `src/modules/<feature>/`

1. **Entity:** Extend `AuditableOwnedEntity` (numeric `id`, `ownerId`, `version`, audit columns, `deletedAt`). Never use NHipster's legacy `BaseEntity`.
2. **Migration:** Author an explicit reversible TypeORM migration (`up` & `down`) in `backend/server/src/migrations/` with FK `ON DELETE` rules, partial unique/sort indexes (`WHERE deleted_at IS NULL`), and sync index `(owner_id, last_modified_date)`. Register in `orm.config.ts`.
3. **DTOs:** Split into `Create*Dto`, `Replace*Dto` (for CRUDForge `PUT`), `Update*Dto` (`PartialType` for `PATCH`), `*ResponseDto`, `Paginated*ResponseDto`, and `*QueryDto`. Exclude `ownerId`, `owner`, and `deletedAt` from input DTOs.
4. **Service:** Enforce `requireAuthenticatedUserId(actor)` and `assertOwnedOrNotFound(entity, actor)` (`404` on foreign/missing records), optimistic locking (`version` check → `409 Conflict`), allow-listed `parseSortParam()`, `PaginatedResponseDto.from()`, and `softDelete()`.
5. **Controller:** Apply `@UseGuards(AuthGuard, RolesGuard)`, `@ApiBearerAuth()`, `@AuthUser()`, `ParseIntPipe`, complete `@ApiOperation` / `@ApiResponse` (including `ErrorResponseDto`), and return `200` on `PUT`/`PATCH` (fix NHipster's `201` bug).
6. **Tests & OpenAPI:** Write unmocked E2E tests covering auth (`401`), cross-user isolation (`404`), client `ownerId` rejection (`400`), pagination/filtering/sort, duplicate conflicts (`409`), optimistic locking (`409`), and soft deletion (`204`). Re-export `docs/api/openapi.json` via `npm run openapi:export -w server`.
7. **PostgreSQL Rollback Verification:** Run `typeorm:migration:run`, `typeorm:migration:revert`, and `typeorm:migration:run` against a clean PostgreSQL 18 test database.

## Step 3 — CRUDForge 1.0.3 Compatibility Check (Isolated)

Derive a stripped `.jdl` (remove `application`, `(table_name)`, `dto`/`service`/`pagination` directives, and `owner to User with builtInEntity`; add `@EnableAudit`) and run:

```bash
node /opt/homebrew/bin/crudforge generate entity.crudforge.jdl /tmp/bloom-crudforge-check --mode entity-only --yes
```
