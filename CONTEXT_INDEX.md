# Context index

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Current
- Last updated: 2026-12-06

Read the current state, then open only the rows that match your task.

## Current state

| | |
| --- | --- |
| Phase | 0/1: subscription bridge and kernel |
| Milestone | M0, M1 and M2 complete; M2 audit corrections made. Stopped at the M2 review checkpoint. |
| Latest handoff | [M2 audit corrections at the review checkpoint](docs/handoffs/2026-12-06-05.md) |
| Verified results | [docs/STATUS.md](docs/STATUS.md) |
| Next authorized action | **None.** Wait for the founder to review the M2 corrections. |
| Blocking M3 | Founder go-ahead; founder review of the ADR 0012 corrections (OQ-018, OQ-019) |

## What to read for a task

Class is the authority class of the document. See [START_HERE.md](START_HERE.md).

| If you need to | Read | Class |
| --- | --- | --- |
| Know what is built and tested | [docs/STATUS.md](docs/STATUS.md) | 3 |
| Know what comes next and what is authorized | [docs/ROADMAP.md](docs/ROADMAP.md), latest handoff | 4, 5 |
| See unresolved decisions | [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) | 5 |
| Read the founder's exact words | [docs/requirements/README.md](docs/requirements/README.md) | 1 |
| Understand purpose and scope | [docs/PRODUCT.md](docs/PRODUCT.md); [docs/VISION.md](docs/VISION.md) is a draft | 4, 5 |
| Get the architecture overview | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 4 |
| Find a decision and its reason | [docs/adr/README.md](docs/adr/README.md) | 2 |
| Read the full approved plan | [docs/plans/PHASE_0_1.md](docs/plans/PHASE_0_1.md) | 4 |
| Set up a machine, start the database | [Windows](docs/setup/WINDOWS.md), [macOS](docs/setup/MACOS.md), [Linux](docs/setup/LINUX.md) | 5 |
| Follow the session rules | [AGENTS.md](AGENTS.md) | 4 |

## What to read for an area of the code

| Area | Decisions | Code |
| --- | --- | --- |
| Provider contract, mock, invocation, bridges | [0003](docs/adr/0003-structured-output-only-providers.md), [0005](docs/adr/0005-uncertain-invocations.md) | `packages/providers/src` |
| Starting and stopping programs, operating systems | [0008](docs/adr/0008-cross-platform-and-platform-adapters.md) | `packages/platform/src`, `packages/providers/src/subprocess` |
| Domain contracts, a new domain | [0001](docs/adr/0001-modular-monolith-with-worker.md) | `packages/kernel/src/domain` |
| Artifacts and storage | [0006](docs/adr/0006-artifact-integrity.md) | `packages/kernel/src/storage` |
| Database, environment stamp, test databases (M2) | [0002](docs/adr/0002-postgres-ledger-and-queue.md), [0009](docs/adr/0009-authoritative-host-and-environment-isolation.md), [0012](docs/adr/0012-database-access-and-environment-stamp.md) (Proposed) | `packages/kernel/src/db`, `packages/kernel/migrations`, `docker-compose.yml` |
| Job queue, concurrency (M3) | [0002](docs/adr/0002-postgres-ledger-and-queue.md), [0009](docs/adr/0009-authoritative-host-and-environment-isolation.md) | Not yet written |
| Lifecycle, feedback, worker (M5, M6) | [0004](docs/adr/0004-generation-scoped-lifecycle.md), [0005](docs/adr/0005-uncertain-invocations.md) | Not yet written |
| Generation inputs, learnings, context (M6) | [0011](docs/adr/0011-future-context-management-layer.md) | Not yet written |
| Documentation and continuity | [0010](docs/adr/0010-knowledge-authority-and-continuity.md) | `scripts/docs-check-lib.mjs` |
| What is deliberately not built | [0007](docs/adr/0007-deferred-capabilities.md) | — |

## Keeping this file correct

Update the current-state table at the end of every session and at every milestone
boundary. `npm run docs:check` fails if a link here is broken or if this file does not
point at the latest handoff.
