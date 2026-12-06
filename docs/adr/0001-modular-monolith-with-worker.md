# ADR 0001 — Modular monolith with a separate worker process

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (Architecture, Initial domain); plan section "Architecture"

## Context

Genesis needs to run long, interruptible experiment cycles on one machine, operated by one
person. The founder specified a local-first TypeScript modular monolith with a separate
worker process, and asked that domain logic stay separate from the kernel.

## Decision

- One repository, npm workspaces, TypeScript throughout.
- Packages: `platform` (operating-system behaviour), `kernel` (state, queue, lineage,
  contracts), `providers` (provider contract, mock, subprocess runner, bridges), and one
  package per domain, starting with `domain-ui-nav`.
- Two applications: `worker` (a separate process that executes jobs) and `cli` (review and
  operations). They share the kernel as a library.
- The kernel never imports a domain package. Domains implement five contracts (candidate
  specification, evaluation fixtures, scoring, trait extraction, artifact production) and
  are registered by id.
- Packages export their TypeScript source directly. There is no build step in M0/M1.

## Consequences

- Nothing is distributed, so there is no service discovery, message broker or network
  protocol to maintain.
- The worker can be killed and restarted independently, which the acceptance criteria
  require to be tested.
- How the worker runs TypeScript outside tests is not yet decided (OQ-010). It must be
  settled in M5 without changing package boundaries.
