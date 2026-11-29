# Bloom — Entity Generation & Integration Guide (Wave 1 Reference Standard)

- **Reference Implementation:** `backend/server/src/modules/life-areas/` (merged in PR #14, `cf9a705`)
- **Master JDL:** `backend/jdl/Bloom.jdl` (single source of truth; never duplicate)
- **Extraction & Validation Scripts:** `backend/jdl/scripts/extract-jdl.mjs`, `backend/jdl/scripts/validate-jdl.mjs`, `backend/jdl/scripts/jdl-utils.mjs`
- **Pinned Backend Generator:** `generator-jhipster-nodejs@4.2.0` (`generator-jhipster@9.4.0`) — isolated outside `backend/package.json`
- **Pinned Frontend Generator:** `@team-codeme/crud-forge@1.0.3` — isolated outside `backend/package.json`

---

## Step 1 — Deterministic JDL Slice Extraction & Validation

Extract a deterministic slice for the target entity (including referenced enums and transitive required relationships):

```bash
node backend/jdl/scripts/extract-jdl.mjs --entities <EntityName> --target nhipster --out /tmp/bloom-nhipster-gen/entity.jdl
node backend/jdl/scripts/extract-jdl.mjs --entities <EntityName> --target crudforge --out /tmp/bloom-crudforge-gen/entity.jdl
node backend/jdl/scripts/validate-jdl.mjs backend/jdl/Bloom.jdl
```

- `validate-jdl.mjs` enforces exact pinned `generator-jhipster-nodejs@4.2.0` / `generator-jhipster@9.4.0` parsing and exits non-zero if the parser is missing, version-mismatched, or rejects the JDL.
- `extract-jdl.mjs` refuses to overwrite existing files unless `--force` is passed and emits explicit diagnostics for unsupported relationship syntax, omitted optional relations, naive CRUDForge plurals, and CRUDForge `required`-relationship limitations.

---

## Step 2 — Isolated NHipster Generation (Optional Scaffolding Reference)

```bash
rm -rf /tmp/bloom-nhipster-gen && mkdir -p /tmp/bloom-nhipster-gen/server/src
cp backend/.yo-rc.json /tmp/bloom-nhipster-gen/.yo-rc.json
cp backend/server/src/orm.config.ts /tmp/bloom-nhipster-gen/server/src/orm.config.ts
cp backend/server/src/app.module.ts /tmp/bloom-nhipster-gen/server/src/app.module.ts
node backend/jdl/scripts/extract-jdl.mjs --entities <EntityName> --target nhipster --out /tmp/bloom-nhipster-gen/entity.jdl
cd /tmp/bloom-nhipster-gen
node /opt/homebrew/bin/nhipster jdl entity.jdl --skip-install --skip-git --skip-client --force
```

> Never copy raw NHipster output directly into `backend/server/src/`; always integrate cleanly into `backend/server/src/modules/<feature>/` using the checklist below.

---

## Step 3 — Mandatory Wave 1 Hardening Checklist

1. **Entity:** Extend `AuditableOwnedEntity` (numeric `SERIAL` `id`, `ownerId`, `version`, audit columns, `deletedAt` where applicable). Declare explicit `@JoinColumn`, scalar FK columns, `@Index()`, and explicit `onDelete` rules.
2. **Migration:** Author an explicit reversible TypeORM migration (`up` & `down`) in `backend/server/src/migrations/` with FK constraints, unique/partial indexes (`WHERE deleted_at IS NULL` where soft-deleted), and sync index `(owner_id, last_modified_date)`. Register in `orm.config.ts`.
3. **DTOs & Shared Version Bounds:**
   - Split into `Create*Dto`, `Replace*Dto` (`PUT`), `Update*Dto` (`PATCH`), `*ResponseDto`, `Paginated*ResponseDto`, and `*QueryDto`.
   - Use `@ValidateIf((_, v) => v !== undefined)` on non-nullable `PATCH` fields (rejecting explicit `null` with `400`) and `@IsOptional()` on nullable fields (preserving `null` clearing).
   - Require `version` using `MIN_ENTITY_VERSION = 1` and `MAX_ENTITY_VERSION = 2147483647` from `src/common/validation/version.util.ts` across all existing-record mutations (`PUT`, `PATCH`, actions, `DELETE ?version=N`).
   - Exclude `ownerId`, `owner`, `deletedAt`, and audit columns from client input DTOs.
4. **Service:**
   - Enforce `requireAuthenticatedUserId(actor)` and server-derived `ownerId`.
   - Validate ownership of any referenced user-owned foreign keys (rejecting foreign, missing, or soft-deleted targets).
   - Execute single-statement atomic `UPDATE ... WHERE id = :id AND owner_id = :ownerId AND deleted_at IS NULL AND version = :expectedVersion AND version < 2147483647` incrementing `version = "version" + 1`.
   - Use PostgreSQL `UPDATE ... RETURNING <allow-listed columns>` mapped via explicit static `Mapper.fromRawRow()` (zero post-update `SELECT`), with transactional fallback for SQLite tests.
   - Distinguish `404 NotFoundException` (missing/foreign/deleted), `409 ConflictException` (`Version exhausted` at `2147483647`), and `409 ConflictException` (stale version or `23505` unique conflict).
   - Use allow-listed `parseSortParam()` (guarding duplicate `id` tiebreaker) and `PaginatedResponseDto.from()` (ADR-002).
5. **Controller & OpenAPI:** Apply `@UseGuards(AuthGuard, RolesGuard)`, `@ApiBearerAuth()`, `@AuthUser()`, `ParseIntPipe`, complete `@ApiOperation` / `@ApiResponse` (including `ErrorResponseDto`), and re-export `docs/api/openapi.json` via `npm run openapi:export -w server` (enforced zero-drift in CI).
6. **Tests:**
   - Unit tests (`npm test -w server -- --runInBand`).
   - Unmocked HTTP E2E tests (`npm run test:e2e -w server -- --runInBand`) covering `401`, `400` (field + version bounds + non-whitelisted `ownerId`), `404` (cross-user + soft-deleted), `409` (stale + duplicate), pagination/sort, and nullable clearing.
   - Real PostgreSQL 18.6 E2E tests (`npm run test:e2e:postgres -w server`) covering concurrent same-version writes, `UPDATE ... RETURNING` interleaved response isolation, update-versus-delete isolation, int4 boundary rejection (`2147483648`, `9007199254740992`), and stored-version `2147483647` overflow protection.
   - Disposable PostgreSQL `migration:run` → `migration:revert` → `migration:run` schema assertions in CI.
   - Isolated CRUDForge `1.0.3` client contract verification (see `e2e/crudforge-client.e2e-spec.ts` and `docs/architecture/crudforge-compatibility.md`).
