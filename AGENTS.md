# Rules for AI agents

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Binding on every AI agent working in this repository
- Last updated: 2026-12-06

These rules come from the founder's requirements in
[docs/requirements/](docs/requirements/README.md) and the approved
[plan](docs/plans/PHASE_0_1.md). Where this file and a requirement disagree, the
requirement governs.

## 1. Start of every session

Do these in order before changing anything.

1. Read the start set only: [START_HERE.md](START_HERE.md),
   [CONTEXT_INDEX.md](CONTEXT_INDEX.md), the latest handoff linked from the index, and
   [docs/STATUS.md](docs/STATUS.md).
2. Verify instead of trusting. Run `git status` and `git log --oneline -10`, then
   `npm ci` and `npm run check`. Compare the results with what the handoff and STATUS.md
   claim. Record any difference in [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) before
   doing other work.
3. Find the next authorized action in the handoff and [docs/ROADMAP.md](docs/ROADMAP.md).
   If none is recorded, or you are unsure it covers your task, stop and ask the founder.
4. Load only the documents the index routes to for that task. Do not read every file.

Your own memory of earlier sessions, a session plan held by your tool, and any summary
without sources are class 5. They never override the repository.

## 2. Never without the founder's explicit authorization

- Invoke a real AI provider (Codex, Antigravity, Copilot). Ask before each single run.
- Install system software, including Docker Desktop.
- Buy anything, enable billing or paid API usage, or deploy publicly.
- Add another Git remote, make the repository public, force-push, or add a CI workflow.
  The private remote `origin` is authorized (Requirement 0006); ask before each push
  until OQ-014 is answered.
- Touch anything outside this repository.
- Go past a milestone gate recorded in [docs/ROADMAP.md](docs/ROADMAP.md).
- Change the core orchestrator, evaluation policy, permissions or budget limits. This
  includes weakening the provider restriction profile.
- Add or change a founder requirement, or approve a Draft document.

## 3. Providers

- Never extract subscription credentials, use undocumented authentication endpoints,
  bypass usage limits, automate a browser login, or fall back to a paid API.
- Run providers only through `invokeProvider`. It refuses to start a provider that cannot
  enforce the structured-output-only profile.
- Start programs only through the subprocess runner, with argument arrays. Never build a
  shell command from strings.
- Automated tests never start a real provider. Do not weaken the spawn guard.
- Before writing a bridge, read the provider's current official documentation and check
  the installed version. Never edit the user's global provider settings.
- An invocation with an unknown outcome is never retried automatically.

## 4. Engineering

- Shared code is platform-agnostic. Operating-system-specific code lives only in
  `packages/platform`.
- No hardcoded paths or drive letters. Use `node:path`, `node:os` and configuration.
- npm scripts call Node-based tools only. No PowerShell or Bash-only syntax.
- The kernel never imports a domain package.
- Never overwrite a candidate, an artifact or a piece of evidence. Add a new record.
- Never commit credentials, `.env` files, runtime data, database files or provider
  authentication state.
- Do not claim a platform, provider or feature works unless a test you ran shows it. Say
  what you ran, on which operating system, and what was skipped.

## 5. Documentation

- Record a founder directive verbatim in `docs/requirements/` on the day it is given. Never
  paraphrase it into the record or edit it afterwards.
- Never rewrite an Accepted ADR. Supersede it with a new one and keep the old text.
- New AI-written documents are Draft (class 5) until the founder approves them.
- At every milestone boundary and material architectural change, update
  [docs/STATUS.md](docs/STATUS.md), [docs/ROADMAP.md](docs/ROADMAP.md),
  [CONTEXT_INDEX.md](CONTEXT_INDEX.md) and [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md),
  and add an ADR for the architectural change.
- Keep this file, START_HERE.md and CONTEXT_INDEX.md short. `npm run docs:check` enforces limits.

## 6. End of every session

Write a handoff before you stop, and at every milestone boundary.

1. Copy [docs/handoffs/TEMPLATE.md](docs/handoffs/TEMPLATE.md) to
   `docs/handoffs/YYYY-MM-DD-NN.md`. Never edit an earlier handoff.
2. Fill in every section: authorization, completed changes with commit ids, decision
   rationale, actual test results, claims not verified, unresolved issues, the next
   authorized action and what is not authorized.
3. Copy verified results into [docs/STATUS.md](docs/STATUS.md).
4. Point the current-state section of [CONTEXT_INDEX.md](CONTEXT_INDEX.md) at the new handoff.
5. Run `npm run check`, then commit the work and the handoff.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install exactly what the lockfile specifies |
| `npm run check` | Type-check, tests and documentation check |
| `npm test` | Tests only |
| `npm run typecheck` | Type-check only |
| `npm run docs:check` | Documentation consistency check only |
