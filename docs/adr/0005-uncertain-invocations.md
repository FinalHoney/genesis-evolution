# ADR 0005 — Uncertain invocations block until a human reconciles them

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 ("Do not assume external calls are exactly-once"); Requirement 0003, amendment 2; plan section "Durability rules"

## Context

A call to an external agent cannot be made exactly-once. If the worker crashes, or a
process tree cannot be confirmed stopped, Genesis does not know whether the provider did
the work or used quota. Retrying automatically could bill the founder twice.

## Decision

- An invocation record is written before the provider is started.
- When the outcome cannot be established, the invocation is `OUTCOME_UNKNOWN`. This covers:
  a worker crash with an invocation in flight; a timeout or cancellation where termination
  of the process tree was not confirmed; an adapter that throws or never answers.
- `OUTCOME_UNKNOWN` is never retried automatically. Its job becomes BLOCKED and the
  experiment is paused with that reason.
- Only a human-authored, recorded reconciliation unblocks it: `ABANDON` (record the slot as
  unsuccessful and continue without it) or `AUTHORIZE_RETRY` (exactly one new invocation,
  with a new attempt number and working directory).
- Resuming a paused experiment does not clear a blocked job.
- A timeout is retryable only when the process tree was confirmed gone.
- The rule applies to every provider, including the mock, so it is tested.

## Consequences

- The system prefers stopping and asking over spending. An experiment can sit blocked.
- On Windows, once a root process has exited its descendants cannot be enumerated, so some
  ordinary races are reported as unknown. That is accepted as the safe direction.
- Fencing keeps late output from an orphaned process out of the ledger.
