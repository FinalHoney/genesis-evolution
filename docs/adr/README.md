# Architecture decision records

- Authority class: 2 (Accepted architectural decisions)
- Status: Current
- Last updated: 2026-12-06

## Rules

- An ADR with status Accepted is never rewritten. To change a decision, write a new ADR
  with `- Supersedes: NNNN` and change the old one's status to `Superseded by NNNN`. The old
  text stays. `npm run docs:check` verifies both links.
- Valid statuses: `Proposed`, `Accepted`, `Rejected`, `Deprecated`, `Superseded by NNNN`.
- Every ADR names its basis: the founder requirement or plan section it comes from.
- ADRs rank below founder requirements. If they disagree, the requirement governs and the
  disagreement goes to [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).

## What "Accepted" means for 0001 to 0011

Each of these decisions is stated in the [Phase 0/1 plan](../plans/PHASE_0_1.md), which the
founder approved on 2026-12-06. The ADR wording was written by an AI agent and has not
been reviewed by the founder one by one (open question OQ-004).

## Index

| No. | Decision | Status | Built in |
| --- | --- | --- | --- |
| [0001](0001-modular-monolith-with-worker.md) | Modular monolith with a separate worker process | Accepted | M0 onwards |
| [0002](0002-postgres-ledger-and-queue.md) | PostgreSQL as ledger and job queue, with a transactional concurrency limit | Accepted | M2, M3 |
| [0003](0003-structured-output-only-providers.md) | Providers are structured-output-only bounded agents that fail closed | Accepted | M1, M9 |
| [0004](0004-generation-scoped-lifecycle.md) | Generation-scoped lifecycle and explicit feedback | Accepted | M5, M6 |
| [0005](0005-uncertain-invocations.md) | Uncertain invocations block until a human reconciles them | Accepted | M1, M3, M5 |
| [0006](0006-artifact-integrity.md) | Artifact integrity: atomic writes, verification, recovery | Accepted | M1, M4 |
| [0007](0007-deferred-capabilities.md) | Capabilities deliberately deferred | Accepted | n/a |
| [0008](0008-cross-platform-and-platform-adapters.md) | Cross-platform support through platform adapters | Accepted | M0, M1, M4 |
| [0009](0009-authoritative-host-and-environment-isolation.md) | One authoritative host, environment isolation, remote clients | Accepted | M2, M3, later |
| [0010](0010-knowledge-authority-and-continuity.md) | Knowledge authority and development continuity | Accepted | M0 |
| [0011](0011-future-context-management-layer.md) | Future Context Management Layer: seams only | Accepted | M2, M6, later |
| [0012](0012-database-access-and-environment-stamp.md) | Database access, environment stamp and test databases | Proposed; accepted in principle ([Requirement 0011](../requirements/0011-m2-audit-corrections.md)), corrections awaiting review | M2 |
