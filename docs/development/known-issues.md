# Bloom — Known Issues & Accepted Residual Risks

- **Last Updated:** 28 November 2026

| # | Category | Severity | Description | Status / Mitigation |
| --- | --- | :---: | --- | --- |
| **KI-1** | Dev Dependencies | Low (Dev-Only) | 19 moderate dev-only `npm audit` findings in `jest@30.5.2` (`glob@13.0.7` / `test-exclude@7.0.2`) and `nodemon@3.1.14` (`minimatch@10.2.6`). Both are at latest upstream releases; `npm audit fix --force` proposes destructive downgrades. | Production audit is **0 vulnerabilities**. Monitor upstream patches via Dependabot. |
| **KI-2** | Account Stubs | Medium | `/api/activate`, `/api/account/reset-password/init`, and `/api/account/reset-password/finish` return HTTP 500 stubs. | Hidden from Swagger via `@ApiExcludeEndpoint()` (ADR-006); scheduled for Release 2 with mail provider integration. |
| **KI-3** | HTTP Hardening | Medium | `helmet` security headers and `@nestjs/throttler` rate limiting on `/api/authenticate` and `/api/register` are not yet installed. | Tracked for pre-production hardening (avoids unnecessary new dependencies during Stage 0). |
| **KI-4** | Docker Compose Prod Default | Low | `backend/docker/app.yml` defaults `DB_PASSWORD` to `bloom_dev_password` when unset. | Replace with `:?` required-variable syntax before any production deployment. |
| **KI-5** | Legacy ESLint Warnings | Low | 4 pre-existing `Unused eslint-disable directive` warnings in generated files (`user.e2e-spec.ts`, `pagination.entity.ts`, `auth.service.ts`). | Non-blocking (0 errors); clean up when refactoring legacy files. |
| **KI-6** | Pending PO Approvals | Governance | MVP business schema details and retention windows (30d soft delete, 72h export expiry, 14d account erasure) await final Product Owner sign-off before Stage 1 entity implementation. | Gate enforced prior to Stage 1 (`LifeArea`). |
