# ADR 0007 — Capabilities deliberately deferred

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (Architecture, Execution instruction); Requirement 0002, decision 4; Requirements 0004 and 0005 (scope control); plan sections "Critical assessment" and "Implementation sequence"

## Context

The founder asked for robust interfaces and demonstrated end-to-end behaviour over
speculative abstraction, and for advanced features to wait until the core acceptance
criteria are met.

## Decision

Not built in Phase 0/1. Each needs a decision before it is introduced.

| Deferred | Until |
| --- | --- |
| Temporal, Redis, Kubernetes, pgvector, dedicated model APIs, fine-tuning, distributed microservices | An actual architectural requirement justifies them |
| Next.js, React, Tailwind Control Centre; Playwright | A web Control Centre is in scope |
| Isolated execution of generated code (containers, no network, no host secrets) | After the acceptance suite passes; separate plan |
| Remote networking, distributed workers, cloud infrastructure, database synchronization | After M0/M1, by founder decision |
| Context Management Layer: retrieval, consolidation, vector stores, knowledge graphs | A future milestone; see ADR 0011 |
| Continuous integration workflow | Founder authorization, since it can consume paid minutes |
| A Git remote | Founder authorization |
| An approval workflow engine for core changes | Something exists that could modify itself |

In this phase generated files are stored as inert artifacts and checked statically. They
are never executed.

## Consequences

- Security requirements about executing generated code are designed later, not claimed now.
- Human authorization for core changes is a documented rule in [AGENTS.md](../../AGENTS.md),
  backed by a policy hash on each generation and protected, hashed evaluation fixtures.
