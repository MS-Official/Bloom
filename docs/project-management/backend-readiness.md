# Backend implementation readiness

The adopted baseline keeps the NestJS and TypeORM modular monolith on PostgreSQL, preserves the existing IAM identifiers, uses explicit migrations and treats OpenAPI as the runtime contract. The [database design](../database/database-design.md) describes proposed business tables and ownership. The [ADRs](../architecture/architecture-decision-records.md) distinguish adopted decisions from those awaiting approval.

## Product owner decisions

- Approve MVP requirements, business data model and retention policy. Reconcile the proposed retention windows with the baseline described in ADR-004.
- Decide UUIDs with a CRUDForge adapter versus numeric identifiers (ADR-001).
- Decide raw arrays with pagination headers versus an envelope with an adapter (ADR-002).
- Identify an independent GitHub reviewer with repository write access to attest to the Antigravity review. GitHub does not count a PR author's own approval.

## Implementation sequence

| Task | Dependencies | Acceptance criteria |
| --- | --- | --- |
| Stage 0 structured API errors and validation | Issue #1 integrated and CI green. ADR-003 provides the baseline. | Invalid and unknown fields return the documented safe field-level envelope. App and end-to-end tests use the same request pipeline. Existing JWT and account flows pass. Link work to [#3](https://github.com/MS-Official/Bloom/issues/3) and [#7](https://github.com/MS-Official/Bloom/issues/7). |
| Stage 0 query and contract foundation | Pagination decision recorded. Structured API errors available. | Allow-listed sorting, bounded zero-based page sizes and stable OpenAPI export have regression tests. If header pagination is approved, counts and links are correct and browser clients can read the headers. |
| Stage 1 LifeArea backend and CRUDForge compatibility spike | Approved database design and ADR-001/002 decisions. Stage 0 checks green. | Migration succeeds on fresh PostgreSQL. Two-user tests cover owner-scoped CRUD and cross-user access. OpenAPI and companion JDL/GDL agree. A disposable entity-only generation checks ID, pagination, PUT, validation and JWT integration. Record deviations and fixture results without committing frontend features. |
| Profile, goals and tasks | LifeArea contract validated and profile/ownership dependencies resolved. | Each module has a migration, reviewed OpenAPI and JDL/GDL changes where applicable, ownership tests and a documented migration check. |

The proposed issue numbers in the earlier [issues plan](github-issues-plan.md) are planning order. Live issues #2–#8 already cover privacy, CRUDForge, sync, planning, client integration, CI and operations. Reuse those issues where their scope matches. Start with the Stage 0 structured error and validation task after the CI gate clears.

CRUDForge 1.0.3 source and the [verification plan](../architecture/crudforge-verification-plan.md) establish JDL/GDL input, zero-based paging, numeric ID assumptions, array responses with `X-Total-Count`, PUT updates, and `none` or Keycloak authentication generation. Bloom's existing JWT remains the authentication baseline. The disposable spike is still needed to validate the chosen contract end to end.
