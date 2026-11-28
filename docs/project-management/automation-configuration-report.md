# Bloom development automation report

Verified on 28 November 2026 (Asia/Colombo). The integration vehicle is [PR #10](https://github.com/MS-Official/Bloom/pull/10), targeting `development`.

## Repository and pull requests

| Location | Contents |
| --- | --- |
| Root | Agent instructions, README and repository configuration |
| `backend/` | npm workspace, shared lockfile, Docker Compose files and generated JHipster tooling |
| `backend/server/` | NestJS startup and configuration, IAM modules, controllers, DTOs, services, entities, TypeORM migrations, unit tests and SQLite-backed HTTP tests |
| `docs/` | Architecture, API, database, product, project management, security and setup documentation |
| `.github/` | Backend CI, Dependabot, PR and issue templates, and CODEOWNERS on the integration PR |

| Branch | Observed role |
| --- | --- |
| `main` | Default and stable branch at `06c70a4`. Changes require an approved release PR. |
| `development` | Integration base at `06c70a4` during validation. |
| `ci/backend-validation` | Original workflow at `4e5db10`, [PR #9](https://github.com/MS-Official/Bloom/pull/9). Closed as superseded by PR #10. Its branch and history remain available. |
| `fix/1-backend-security` | Existing remediation, planning and automation branch for PR #10. |

Issues #1–#8 cover security, journal privacy, CRUDForge, synchronization, planning, client integration, testing and recovery. The implementation still consists chiefly of generated IAM. Account activation and password reset are stubbed, the adopted structured validation and public user protection changes are pending, and the business domains, privacy workflows and synchronization are planned. See [backend readiness](backend-readiness.md) for decisions and task acceptance criteria.

## Automation

- **Agent handoff.** Codex implements using `AGENTS.md`. Google Antigravity independently reviews the final SHA in a separate session using `GEMINI.md`. Record genuine Antigravity findings and the reviewed SHA in the PR. Resolve blocking findings before integration. Both sessions can use the existing subscriptions.
- **GitHub Actions.** Every PR into `development` or `main` runs `Backend validation` and `Production dependency audit`. Validation uses Node 24 and checks clean installation, compilation, lint/unit tests and HTTP end-to-end tests. Audit checks the production lockfile and fails on high or critical findings. Both also run on pushes to `development`. Actions use read-only content permissions.
- **Protection.** Active GitHub rulesets [protect main](https://github.com/MS-Official/Bloom/rules/28285430) and [protect development](https://github.com/MS-Official/Bloom/rules/28285431). Both require a PR, resolved conversations, both GitHub Actions checks and an up-to-date branch. Development requires zero approving GitHub reviews for the solo workflow. Main still requires one. New commits dismiss stale reviews. Force pushes and deletion are blocked. Repository auto-merge is enabled. Use it on PRs to `development` under those rules. Product owner permission is required before opening a PR to `main`.
- **Dependency maintenance.** Dependabot config requests weekly npm workspace and GitHub Actions version PRs against `development`. GitHub reads this config from the default branch, so it takes effect after an approved release puts it on `main`. Automatic security PRs were disabled, which avoids bot PRs into the default branch. Dependabot alerts were enabled. Handle security fixes in PRs to `development`. [GitHub Dependabot configuration reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference)
- **Contribution workflow.** CODEOWNERS names `@MS-Official`. Independent AI review is a documented development gate and must be verified before enabling PR auto-merge. GitHub uses default-branch contribution templates when opening new issues and PRs.

## Validation and remaining findings

| Evidence | Result |
| --- | --- |
| [PR #9 run 46124374031](https://github.com/MS-Official/Bloom/actions/runs/46124374031) | Install, build and unit tests passed. Production audit failed with 2 critical, 2 high and 4 moderate findings on the original tree. |
| [PR #10 run 46125661619](https://github.com/MS-Official/Bloom/actions/runs/46125661619) | Both required jobs passed on `4f7ee37`. |
| Local Node 24.22.0 and npm 11.19.1 | Clean install and compilation passed. Unit tests passed 11/11 with four existing lint warnings. HTTP end-to-end tests passed 19/19 after allowing localhost binds. |
| Production npm audit | 0 findings in the remediated lockfile. |
| Full workspace audit | 19 moderate development-only findings (0 critical, 0 high, 19 moderate, 0 low) after removing unused JHipster generators and updating `eslint` (`10.16.0`) and `rimraf` (`6.1.4`). Remaining moderate findings are confined to `jest@30.5.2` (`glob`) and `nodemon@3.1.14` (`minimatch`), both already at their latest upstream releases with no non-breaking fix yet. |

The existing remediation removes the unused Eureka and cloud-config integrations. Removing `eureka-js-client` drops `request` and its affected paths to `form-data`, `qs`, `tough-cookie` and `uuid`. Other dependency paths may still include patched packages such as `form-data` and `qs`. The remediated NestJS Express adapter resolves Multer 2.5.0 in place of 2.4.0. The integration also forwards explicit seed passwords through Compose and prevents default seed accounts in production. The historical JWT secret still needs rotation wherever it was used. Password reset, activation, rate limiting, user directory protection and PostgreSQL migration validation remain separate work.

## GitHub Project

[Project 6](https://github.com/users/MS-Official/projects/6) has native workflow automation. The verified intake rule adds open Bloom issues. Linking a PR moves its issue to In progress, and the merged and closed workflows set qualifying items to Done. PR #10 is linked to the Project. Issue #1 is In review and issue #7 is In progress. Issue #3 remains in Backlog pending the contract decisions.

Start with structured API errors and shared request validation after the security and CI baseline lands. Then finalize query conventions and run the backend-only `LifeArea` CRUDForge spike after the owner confirms the schema and contract decisions. [Backend readiness](backend-readiness.md)


## Owner-only release approval

Keep the existing main ruleset active. For an explicitly authorized future release, configure a GitHub `production-release` environment with `MS-Official` as its sole required reviewer, administrator bypass disabled, self-review allowed for the sole owner, and a protected-branch restriction. Use a manually dispatched release workflow from a trusted protected ref with a pinned release candidate SHA. Record the environment approval against that SHA and grant the approval job read-only repository access. The environment gate authorizes the release workflow. GitHub's current main ruleset still requires an independent PR approval, so a solo merge to main remains blocked until the owner explicitly authorizes a separate change to the release rules. [GitHub environment protection rules](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)


## Stage 1 review update

PRs #10–#13 are integrated in `development` at `8696b81`. [PR #14](https://github.com/MS-Official/Bloom/pull/14) remains open for corrections. Antigravity implements. Codex independently reviews and posts findings against the head SHA. The [agent handover](../development/agent-handover.md) records current evidence and continuation.

The live [development ruleset](https://github.com/MS-Official/Bloom/rules/28285431) now requires three GitHub Actions checks: Backend validation, PostgreSQL migration validation and Production dependency audit. The development PR and conversation-resolution requirements continue to apply. Keep PR #14 on hold while its concurrency, JDL parser compatibility and workflow findings are open.
