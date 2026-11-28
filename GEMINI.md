# Bloom implementation and review handoff

Google Antigravity is the primary implementation agent. Codex is the independent reviewer. Apply the shared [development instructions](AGENTS.md). Start from the issue and compare the implementation head with the target branch. Record the reviewed commit SHA and verify that the PR targets `development` for implementation.

Review module boundaries, ownership and role checks, input validation, secret handling, migration safety, OpenAPI and JDL/GDL compatibility, and regression coverage. Check the recorded install, compilation, unit, end-to-end and production audit results. Treat proposed decisions as pending until the product owner records approval.

Report actionable findings by severity with file and line references and the expected correction. If there are no findings, state that and list verification gaps. Re-review the current head after changes. Leave implementation to Antigravity and record continuation in the shared handover. Record findings as review evidence for the product owner. Do not submit a GitHub approval as the author.
