# Wave 1 final independent review

Reviewed `f390e982a189f110d7daba41eb6df13ae7e10599` on [PR #14](https://github.com/MS-Official/Bloom/pull/14), targeting `development`. **Hold integration.** The [review comment](https://github.com/MS-Official/Bloom/pull/14#issuecomment-7241822627) contains file references and reproduction evidence. Project issue #3 is In progress.

| Original finding | Result at the reviewed head |
| --- | --- |
| Lost update with two writes supplying the same version | Partially resolved. PostgreSQL same-version PATCH and archive/PATCH tests passed. Two unversioned updates both returned 200 and the final version was 3. PUT and DELETE share the conditional predicate design but the supplied PostgreSQL suite does not exercise all combinations. |
| Mutation response isolation | New regression. With the first response read held until the next-version PATCH completed, both HTTP 200 responses contained the second payload and version 3. The first write should return its own payload at version 2. |
| Migration rollback and OpenAPI drift checks | Resolved. Disposable PostgreSQL up/down/up restored the table and partial unique index. Clean OpenAPI export matched byte for byte and a modified baseline differed. CI uses exit-on-error SQL assertions and a Git diff check. The hosted workflow itself was observed on a passing run only. |
| Concurrent duplicate names | Resolved. PostgreSQL tests for competing creates and renames passed. |
| PATCH null and blank names | Resolved by E2E tests, including nullable field clearing. |
| ID descending and pagination | Resolved by HTTP E2E tests and stable secondary sort. |
| Pinned NHipster syntax | Resolved locally. The pinned parser accepted 24 entities (14 MVP and 10 Release 2). The old invalid directive failed. Required Linux CI still skips the pinned parser when the hard-coded Homebrew path is absent. |
| Extraction and generated-client contract | Partially resolved. Seven extraction tests passed. Relationship-heavy slices retained referenced enums and supported dependencies, were deterministic when selection order changed, and refused overwrite. Unsupported relation syntax can be silently skipped and required markers are removed from CRUDForge output. |

Clean workspace install, compilation, lint with existing warnings, 19 unit tests, 31 HTTP E2E tests, and the three existing PostgreSQL tests passed. The independent response-isolation test failed as expected from the observed behavior. Production dependency audit was clean. The full audit had 19 moderate development findings. Server-derived ownership, normalized errors, numeric IDs and deleted-row exclusion are covered by source inspection and the HTTP suite. [GitHub Actions evidence](https://github.com/MS-Official/Bloom/actions/runs/46161256040)

Actual CRUDForge 1.0.3 entity-only generation and isolated NHipster 4.2.0 generation succeeded. The generated CRUDForge client uses numeric IDs and echoes the ID in PUT. Its default route has a service prefix, the list mapping expects a raw array, and the generated model has no version field. The generated client does not supply JWT, PATCH, archive or versioned delete behavior. The fixture verifies a hand-written envelope mapping. A generated Angular service and its adapters have yet to be exercised together against the backend.

## Antigravity correction prompt

Continue on the existing PR #14 branch from the current remote head. Keep the approved IAM, ownership and modular-monolith boundaries.

1. Return the exact committed mutation result. On PostgreSQL use the conditional UPDATE result or a same-transaction read secured by the write lock. Preserve SQLite test semantics. Demonstrate two successful sequential-version writes with intentionally interleaved response timing and assert that each response contains its own payload and version. Exercise update/delete timing too.
2. Reconcile the direct API and synchronization contracts with the product owner. Recommend requiring a positive expected version for PUT, PATCH, archive and DELETE. If approved, apply it to DTOs, OpenAPI, generated-client mapping and PostgreSQL tests. Verify structured missing/invalid 400, stale live 409 and missing/foreign/deleted 404. Preserve nullable field clearing and duplicate-name 409.
3. Provision and verify the exact NHipster parser in isolated Linux CI. Fail when the parser is missing, its version is wrong, or it rejects the source. Test unsupported relationship reporting and preservation of required constraints, including target limitations.
4. Generate the pinned CRUDForge LifeArea client in a disposable workspace and test the actual service plus a test-only adapter. Demonstrate the explicit resource URL, JWT, numeric IDs, envelope totals, version round trips, mutation methods and structured 400/409 handling. Keep production frontend outside scope.
5. Push corrections to PR #14 and provide the new head SHA and CI evidence. Keep Wave 2 and any merge pending independent re-review.
