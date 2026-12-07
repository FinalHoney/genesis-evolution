# Architecture

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Current
- Last updated: 2026-12-06
- Sources: [plan](plans/PHASE_0_1.md); decisions in [adr/](adr/README.md)

This is an overview. The decisions and their reasons are in the ADRs; what is actually
built is in [STATUS.md](STATUS.md).

## Shape

A local-first TypeScript modular monolith on npm workspaces, with a separate worker
process, PostgreSQL as both ledger and job queue, and a CLI for review.
([ADR 0001](adr/0001-modular-monolith-with-worker.md), [ADR 0002](adr/0002-postgres-ledger-and-queue.md))

```
                 +-----------+        +------------------+
   operator ---> |  apps/cli | -----> |                  |
                 +-----------+        |  packages/kernel | ---> PostgreSQL (ledger + queue)
                 +-------------+      |                  | ---> artifact store (filesystem)
                 | apps/worker | ---> |                  |
                 +-------------+      +------------------+
                                         |            |
                              domain contracts   provider contract
                                         |            |
                         packages/domain-ui-nav   packages/providers ---> provider CLIs
                                                      |
                                               packages/platform
```

## Packages

| Package | Responsibility | Present |
| --- | --- | --- |
| `packages/platform` | Executable discovery, spawning, process-tree termination, filesystem durability, behind one interface with `win32` and `posix` implementations | Yes (durability is interface only) |
| `packages/providers` | Provider contract, `invokeProvider`, mock provider, subprocess runner, spawn guard; later the three bridges | Yes (no bridges) |
| `packages/kernel` | Domain contracts and registry, artifact path rules, storage contract, configuration; later schema, state machine, job queue, lineage, feedback | Partly |
| `packages/domain-ui-nav` | Project 001 plugin and protected fixtures | No (M7) |
| `apps/worker` | Claims and executes jobs, heartbeats, reconciles | No (M5) |
| `apps/cli` | Experiment, status, review, feedback, reconciliation commands | No (M6) |

Dependency direction: `kernel` → `providers` → `platform`. The kernel never imports a
domain package; a domain is registered by id and implements five contracts: candidate
specification, evaluation fixtures, scoring, trait extraction, artifact production.

## Rules that shape the code

- **Lifecycle.** QUEUED → PLANNING → GENERATING → EVALUATING → AWAITING_FEEDBACK →
  LEARNING → COMPLETED belongs to a generation; an experiment is its long-lived parent.
  Feedback is an explicit event with a continue or stop decision.
  ([ADR 0004](adr/0004-generation-scoped-lifecycle.md))
- **Durability.** Transactional claims, leases, fencing tokens, bounded retries,
  idempotency keys, reconciliation, and a concurrency limit enforced inside the claim
  transaction. ([ADR 0002](adr/0002-postgres-ledger-and-queue.md))
- **Providers.** Structured output only. Every task carries a restriction profile; a
  provider that cannot enforce it is not started. Output is validated against a schema.
  ([ADR 0003](adr/0003-structured-output-only-providers.md))
- **Unknown outcomes.** Never retried automatically; a human reconciles them.
  ([ADR 0005](adr/0005-uncertain-invocations.md))
- **Artifacts.** Content-addressed, written atomically, verified on every read, reconciled
  against the ledger. ([ADR 0006](adr/0006-artifact-integrity.md))
- **Platforms.** Windows x64, macOS, Linux. Operating-system code only in
  `packages/platform`. ([ADR 0008](adr/0008-cross-platform-and-platform-adapters.md))
- **Topology.** One authoritative execution host; other machines are development or review
  clients; environments are isolated by role.
  ([ADR 0009](adr/0009-authoritative-host-and-environment-isolation.md))
- **Knowledge.** The repository is the source of truth, with five authority classes.
  ([ADR 0010](adr/0010-knowledge-authority-and-continuity.md))
- **Context.** Seams are kept for a future Context Management Layer; none of it is built.
  ([ADR 0011](adr/0011-future-context-management-layer.md))

## How a provider is invoked

Implemented in `packages/providers/src/invoke.ts`. In order:

1. Validate the task. A task that weakens the restriction profile is rejected.
2. Stop if already cancelled. Require an absolute, existing, empty working directory.
3. Bound initialization (including all three probes) by one `timeoutMs` budget.
   Pass the cancellation/deadline signal to probes; a late reply cannot advance the invocation.
4. Check availability, then authentication. Failure pauses; nothing is started.
5. Verify every required restriction is enforceable. If not, nothing is started.
6. Recheck cancellation and the deadline immediately before execution. Once dispatched,
   execution has its own timeout and backstop grace for confirming termination.
7. Validate the raw response envelope. A malformed envelope after dispatch means
   `OUTCOME_UNKNOWN`, not a retryable output error. Discard the output if the run was not restricted as required, if the agent was seen
   acting outside its profile, or if the output does not match the schema.

## Security position in this phase

- Generated files are never executed. Isolation of generated code is deferred.
  ([ADR 0007](adr/0007-deferred-capabilities.md))
- Provider agents run on the host with the user's credentials, so they get no shell, file
  or network tools, enforced by provider controls, not by prompts or directories.
- Child processes receive an explicit minimal environment. Host secrets and API keys are
  not passed on.
- Services bind to loopback. Nothing is deployed.

## Configuration

Environment variables, validated with Zod (`packages/kernel/src/config.ts`). See
`.env.example`. There is no default database connection and no default data directory.

After the project rename, shell settings for role, data directory and real-provider
opt-in use `GENESIS_EVOLUTION_` instead of `GENESIS_`; `DATABASE_URL` is unchanged.
Old names are not aliases. Leave the opt-in unset. Only its spelling changed from
ADR 0003: the exact-value check, unconditional test guard and per-run approval remain.

## Tooling

Node 22 (pinned), TypeScript, Vitest, Zod, Drizzle ORM over postgres.js, and PostgreSQL 18
through Docker Compose. Packages export TypeScript source; there is no build step yet.

## Database (M2)

`packages/kernel/src/db`: schema, versioned migrations in `packages/kernel/migrations`, the
environment stamp and role checks, and a harness that gives each test its own database.
How the stamp and the loopback rule work: [ADR 0012](adr/0012-database-access-and-environment-stamp.md)
(Proposed). Only the ledger foundation exists: `genesis_instance`, `experiments`,
`generations`, `state_transitions`. Job, lineage, feedback and learning tables arrive with
the milestones that use them.
