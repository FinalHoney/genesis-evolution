# ADR 0004 — Generation-scoped lifecycle and explicit feedback

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (Persistent experiment lifecycle, Evolutionary requirements); plan section "Critical assessment of the specification", items 1 to 4

## Context

The specified states end in COMPLETED, yet feedback must feed "a subsequent generation".
If the lifecycle belonged to the experiment, completing it would leave no room for the
next generation. The specification also set limits (three candidates, one repair, never
overwrite) that interact.

## Decision

- QUEUED → PLANNING → GENERATING → EVALUATING → AWAITING_FEEDBACK → LEARNING → COMPLETED
  is the lifecycle of a **generation**. PAUSED, FAILED and CANCELLED are supported.
- An **experiment** is the long-lived parent with a coarse status: ACTIVE, PAUSED,
  COMPLETED, CANCELLED, FAILED.
- AWAITING_FEEDBACK has no job. Nothing can be claimed, so no provider is called.
- Feedback is a persistent, explicit event carrying a `continue` or `stop` decision.
  Submitting it writes the event, the transition to LEARNING and the learning job in one
  transaction. Nothing proceeds on silence. A per-experiment generation cap bounds the loop.
- Generation 0 holds up to three `seed` candidates. Later generations hold two
  `refinement` candidates with parents and one `exploratory` candidate.
- A repair is a new immutable candidate that points at the one it repairs. The database
  enforces at most one repair per candidate and three slots per generation.
- Objective measurements and subjective human preferences are stored in separate tables
  and never merged into one score. Unsuccessful outcomes are recorded.
- PLANNING and LEARNING are deterministic in this phase. GENERATING is the only stage that
  calls a provider: at most three candidates plus three repairs per generation.

## Consequences

- Every transition is a row, so the full history of a generation can be replayed.
- Lineage is a property of immutable rows and survives restarts by construction.
