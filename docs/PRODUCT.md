# Product: what Phase 0/1 delivers

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Current
- Last updated: 2026-12-06
- Sources: Requirement 0001; [plan](plans/PHASE_0_1.md)

## The deliverable

One complete, human-guided evolutionary cycle, run by a worker process against a
deterministic mock provider, with every step recorded in PostgreSQL:

1. An operator creates an experiment in a domain.
2. The worker plans a generation and asks a provider for up to three candidates.
3. Each candidate is stored as immutable artifacts and measured objectively.
4. The generation waits for explicit human feedback. Nothing happens while it waits.
5. The operator submits feedback through a CLI, with a decision to continue or stop.
6. Genesis Evolution derives learnings from that feedback and uses them as inputs to the next
   generation.

Real provider bridges (Codex, Antigravity, Copilot) come after this works on the mock.

## Who uses it

One person, the founder, on a local machine, through a command-line interface.

## Acceptance criteria

From Requirement 0001. The implementation is accepted only when all hold. Current state of
each is in [STATUS.md](STATUS.md).

- PostgreSQL persistence works.
- The worker executes a deterministic mock experiment end to end.
- All state transitions are persisted.
- Worker termination and restart are tested.
- Duplicate job execution cannot corrupt the ledger.
- A generation can enter AWAITING_FEEDBACK and remain there without consuming provider resources.
- Explicit human feedback is persisted and incorporated into a subsequent generation's inputs.
- Candidate lineage survives restarts.
- Provider failures and quota exhaustion are handled without uncontrolled retries.
- No real provider usage occurs during automated tests.
- Actual test results are distinguished from unverified claims.

Added by later requirements and the approved plan:

- The experiment concurrency limit holds under simultaneous workers. (R-0003)
- An invocation with an unknown outcome is never retried without a human decision. (R-0003)
- Provider restrictions fail closed. (R-0003)
- Artifacts and the ledger stay consistent, or the inconsistency is detected. (R-0003)
- A development environment cannot touch the authoritative database. (R-0004)
- A fresh agent session can continue from the repository alone. (R-0005; future test)

## First domain

Project 001: navigation components for small-business websites. In this phase candidates
are a few small files, stored as inert artifacts and checked statically. They are not
executed or rendered.

## Not in this phase

See [ADR 0007](adr/0007-deferred-capabilities.md).
