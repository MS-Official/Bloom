# Stage 0 backend implementation plan

Start after PR #10 lands and development CI passes. Use existing issues [#3](https://github.com/MS-Official/Bloom/issues/3) and [#7](https://github.com/MS-Official/Bloom/issues/7). The [PRD](../product/product-requirements-document.md), [logical ERDs](../database/entity-relationship-diagram.md), [ADRs](../architecture/architecture-decision-records.md) and [backend readiness plan](backend-readiness.md) define the constraints.

| Order | Work and acceptance criteria |
| --- | --- |
| 1. Structured errors and validation | Share bootstrap configuration between production startup and HTTP tests. Enable DTO transformation, whitelist validation, and reject unknown fields. Map validation failures to ADR-003 field details, safely normalize HTTP exceptions, and redact internal errors and rejected values. Test nested DTOs, malformed input, unknown fields, sanitized 500 responses, and existing JWT/account contract behavior. Document any approved change to legacy endpoints. |
| 2. Ownership enforcement | Derive ownership from the authenticated principal and bind it into service queries and writes. Reject owner and audit fields in public DTOs. Require same-owner relation lookups inside writes and return 404 for missing or foreign records. Verify two-user list, detail, update, delete and relation cases. Preserve explicit administrator-only IAM routes and address the public user directory under ADR-005. |
| 3. API contract foundation | Export deterministic OpenAPI 3.0 in CI, describe authentication and shared errors, validate zero-based pagination and bounded page sizes, and allow-list filters and sorts. Preserve published IAM paths. Apply the approved list response shape and test empty and last pages, totals, ordering and browser-readable headers where applicable. Keep runtime OpenAPI and future JDL/GDL fixtures in parity. |

## LifeArea compatibility spike

Prepare a backend-only vertical slice after Stage 0 and written decisions on the MVP data model, retention, ADR-001 identifier type and ADR-002 pagination. The ERD links `life_areas.owner_id` to the existing IAM user key. Use the [database dictionary](../database/data-dictionary.md) and [API contract example](../api/api-contract-specification.md) to define fields and DTOs. Document the distinct meanings of archive and soft delete. Add an explicit migration, versioned updates, ownership tests and a fresh PostgreSQL migration check. Verify stale writes atomically and keep cross-user records out of conflict responses.

Use synthetic data and CRUDForge 1.0.3 entity-only generation in a disposable directory. Compare JDL/GDL and OpenAPI, then verify key typing, zero-based paging, list headers or envelope adapter expectations, PUT, validation errors and Bloom's JWT flow. Record compatibility gaps and the adapter decision in the spike results. No business entity migration or frontend code belongs in this planning change.

## Decisions required before business implementation

- Approve the MVP and the business schema, including retention, purge and erasure windows.
- Choose UUIDs with a CRUDForge adaptation or numeric identifiers, and record the offline consequences.
- Choose array plus headers or JSON envelope plus adapter. Confirm client-write version requirements before publishing the spike contract.
