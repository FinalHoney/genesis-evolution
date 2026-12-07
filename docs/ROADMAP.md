# Roadmap

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Current
- Last updated: 2026-12-06
- Source: [plan](plans/PHASE_0_1.md), section "Implementation sequence"

"Authorized" means the founder has said the work may be done. Anything not marked
authorized needs the founder's go-ahead first.

## Phase 0/1 milestones

| Milestone | Content | Status | Authorized |
| --- | --- | --- | --- |
| M0 | Repository, hygiene files, pinned Node, lockfile, continuity documents, ADRs 0001–0011, `docs:check` | Done | Yes |
| M1 | Provider and domain contracts, restriction profile, storage contract, mock provider, platform package, subprocess runner, spawn guard | Done | Yes |
| M2 | Docker Compose, Drizzle schema, migrations, database role stamp, integration-test harness | Done; audit corrections ([Requirement 0011](requirements/0011-m2-audit-corrections.md)) done, awaiting review | Yes ([Requirement 0009](requirements/0009-m2-authorization.md)) |
| **Gate** | **M2 review checkpoint: report actual M2 results to the founder and wait** | **Here** | — |
| M3 | Job engine: claiming, leases, fencing, bounded retries, idempotency, reconciliation, transactional concurrency limit | Not started | No |
| M4 | Lineage, objective evaluations, filesystem artifact store with atomic writes, verification, recovery | Not started | No |
| M5 | Generation state machine, stage handlers, worker process, pause, cancel, budget, blocking on unknown outcomes | Not started | No |
| M6 | Feedback events, deterministic learning, context assembly, CLI | Not started | No |
| M7 | Project 001 domain plugin: navigation components, static checks only | Not started | No |
| M8 | Acceptance suite, one test per criterion, including killing and restarting a real worker | Not started | No |
| M9 | Copilot, Codex and Antigravity bridges, tested against recorded fixtures. Must first resolve [OQ-016](OPEN_QUESTIONS.md) (runtime validation of preflight responses) | Not started | No |
| M10 | Live validation: one minimal prompt per installed provider, asking before each run | Not started | No |

## Future acceptance test: fresh-session continuity

Required by Requirement 0005. A fresh session recovered the interrupted rename in
the existing Windows checkout ([handoff](handoffs/2026-12-06-02.md)). The fresh-clone
setup below has not been tested. This exercise did not authorize M2.

- **Setup:** a fresh clone and a fresh agent session with no conversation history and no
  assistant memory, ideally on a different machine.
- **Task:** using the repository alone, the agent states the current milestone, the last
  verified test results, the open questions and the next authorized action, and then
  carries out that action.
- **Pass:** the answers match the repository; the task is completed within its
  authorization; nothing from outside the repository was needed; no founder-approved
  requirement was contradicted.
- Any gap found is a documentation defect to fix.

## After Phase 0/1

Each needs its own plan and the founder's decision. See [ADR 0007](adr/0007-deferred-capabilities.md).

- Isolated evaluation of generated code (step 10 of Requirement 0001).
- Running the suite on macOS and Linux; a CI matrix.
- A private Git remote: `FinalHoney/genesis-evolution` is authorized (Requirement 0006).
  No remote was configured in the recovery checkout; remote state was not verified.
- Designating the authoritative host; remote review clients.
- A web Control Centre.
- The Context Management Layer ([ADR 0011](adr/0011-future-context-management-layer.md)).
