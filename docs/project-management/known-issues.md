# Bloom — Known Issues, Blockers & Residual Risks

- **Last Updated:** 28 November 2026

| # | Category | Severity | Description | Mitigation / Status |
| --- | --- | :---: | --- | --- |
| **KI-1** | CRUDForge JDL Parser | Medium | CRUDForge `1.0.3` rejects `(table_name)`, `application`, `dto/service/pagination`, and `with builtInEntity` from `backend/jdl/Bloom.jdl`. | Maintain `Bloom.jdl` as master schema; derive stripped CRUDForge `.jdl` inputs (`@EnableAudit`, no `owner` relation) per `entity-generation-guide.md`. |
| **KI-2** | CRUDForge Naive Pluralization | Medium | CRUDForge `1.0.3` forms URLs via `${kebabCase(entity)}s` (e.g., `JournalEntry` → `journal-entrys`, `FinanceCategory` → `finance-categorys`). | Override `resourceUrl` in CRUDForge merge zones when generating entities ending in `y`. |
| **KI-3** | CRUDForge Pagination Adapter | Medium | CRUDForge `1.0.3` expects raw array + `X-Total-Count` header, whereas Bloom uses ADR-002 `{ data, meta }` JSON envelopes. | Implement thin Angular `HttpInterceptor` adapter during frontend scaffolding (Stage 5). |
| **KI-4** | NHipster Raw Output Security | High (Process) | Raw NHipster `4.2.0` entities lack ownership isolation, soft deletion, optimistic locking, migrations, and strict DTO validation. | Never copy raw NHipster output directly; always apply the hardening checklist in `entity-generation-guide.md`. |
| **KI-5** | Dev-Only Audit Findings | Low | 19 moderate dev-only `npm audit` findings in `jest@30.5.2` (`glob`) and `nodemon@3.1.14` (`minimatch`); `0` production vulnerabilities. | Tracked via Dependabot; do not run `npm audit fix --force`. |
| **KI-6** | Local Homebrew Node 26 `libsimdjson` | Low (Local Env) | `/opt/homebrew/bin/node` (26.5.0) fails with missing `libsimdjson.33.dylib` when prepended ahead of Node 24.22.0. | Invoke global CLIs via `node /opt/homebrew/bin/nhipster` and `node /opt/homebrew/bin/crudforge` using Node 24.x. |
| **KI-7** | Account Stubs & Pre-Prod Hardening | Medium | HTTP 500 account stubs hidden from Swagger (ADR-006); `helmet`, `@nestjs/throttler`, and required `DB_PASSWORD` in `app.yml` remain pre-production follow-ups. | Scheduled before production deployment. |
