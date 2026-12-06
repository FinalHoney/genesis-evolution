# ADR 0002 — PostgreSQL as ledger and job queue, with a transactional concurrency limit

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (Persistent experiment lifecycle); Requirement 0003, amendment 1; plan section "Durability rules"

## Context

The ledger must survive worker crashes, and duplicate job execution must not corrupt it.
A second system for queuing (Redis, Temporal) would add a consistency boundary between
"what happened" and "what is queued". The founder asked that these be deferred.

The architectural review pointed out that `FOR UPDATE SKIP LOCKED` only stops two workers
taking the same job. It does not limit how many experiments run at once.

## Decision

- PostgreSQL holds both the ledger and the job queue. Drizzle ORM manages the schema.
- Ledger tables are append-only. Only job rows and status columns are updated.
- Stage completion, the state transition and the next job are written in one transaction.
- Each claim increments a fencing token. Every worker write is conditional on lease owner
  and token, so a stale worker's writes are rejected.
- Leases are renewed by heartbeat and reconciled at worker start and periodically.
- Idempotency keys are unique constraints.
- **Concurrency limit:** every claim and every reconciliation first takes one
  transaction-scoped advisory lock. Inside that transaction the claimer counts the
  distinct experiments holding a running or blocked job, and claims only if the job's
  experiment is already among them or the count is below the limit (default one). The
  check and the claim commit together.

## Consequences

- Claims are serialized. That is acceptable at a default concurrency of one experiment.
- The limit must be proven with simultaneous-worker integration tests in M3.
- PostgreSQL is a hard dependency from M2. Docker Compose provides it locally.
