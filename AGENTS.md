# Bloom development instructions

Google Antigravity is the primary implementation agent. Codex independently reviews the final diff and verifies security, architecture, quality and GitHub checks. Use [GEMINI.md](GEMINI.md) for implementation and [the handover](docs/development/agent-handover.md) to coordinate. Work through the existing subscriptions and GitHub Actions. Never add paid APIs or send repository credentials, real user data, or production logs to either agent.

## Repository and architecture

- Read the issue, [ADRs](docs/architecture/architecture-decision-records.md), [backend standards](docs/architecture/backend-development-standards.md), and relevant product, API and database docs before editing. Preserve validated behavior and record owner decisions in the relevant ADRs.
- Keep the NestJS, TypeScript, TypeORM and PostgreSQL modular monolith. Keep HTTP controllers thin and business logic in services. Use explicit DTOs and migration files. Preserve IAM identifiers and deployed migrations. Validate migrations on an isolated PostgreSQL instance and keep SQLite test compatibility.
- Scope user-owned reads and writes to the authenticated owner. Test cross-user IDs and references. Validate input, redact private payloads and tokens, use environment-managed secrets, and keep production defaults restrictive.
- Use `backend/jdl/Bloom.jdl` as the business domain source. Keep runtime OpenAPI 3.0 and derived generator inputs in sync. Follow the [CRUDForge verification plan](docs/architecture/crudforge-verification-plan.md). Obtain product owner decisions on identifiers and pagination before committing a business schema or public list contract. Backend work only in the current phase.
- For backend changes run `npm ci`, `npm run build:app`, `npm test -w server -- --runInBand`, `npm run test:e2e -w server -- --runInBand` and `npm audit --omit=dev --audit-level=high` from `backend/`. Investigate failing checks and cover behavioral changes with focused tests. Record validation evidence and update affected technical docs under `docs/`.

## Branches and review

- `main` holds approved releases. Never push directly to it. Only open a release PR into `main` with explicit product owner approval.
- Base implementation work on `development` and target it in PRs. Reuse existing branches and PRs. Use `feature/<issue-number>-<description>`, `fix/<issue-number>-<description>`, `docs/<description>`, `ci/<description>` and `release/<version>` and `refactor/<description>`.
- Link the issue and record test results. Request Codex review of the current head and resolve blocking findings. Record the independent findings and reviewed SHA in the PR. Development requires zero GitHub approvals for solo development. Enable auto-merge only after the independent review is recorded, blocking findings and conversations are resolved, and all required checks pass on that SHA. Never bypass a failed check.
