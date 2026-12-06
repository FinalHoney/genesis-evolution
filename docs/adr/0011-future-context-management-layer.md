# ADR 0011 — Future Context Management Layer: seams only

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0005 (Internal evolutionary context requirements, Scope control); plan section "Future Context Management Layer"

## Context

Over many generations, what Genesis feeds its agents will grow, go stale and contradict
itself. The founder wants a dedicated Context Management Layer in a future milestone and
wants the architecture to keep room for it, without building it now.

## Decision

Nothing is built for this layer in Phase 0/1. The kernel keeps these seams:

- **Reproducible input snapshots.** Each generation's frozen inputs record a content hash
  and the identifier of every source they were assembled from (feedback events, learnings,
  parent candidates, fixture hashes, policy hash). The request sent to a provider is stored
  with its invocation.
- **One context assembly boundary.** Next-generation inputs are built behind a single
  kernel interface. This phase ships a deterministic, size-bounded implementation; a later
  layer replaces it.
- **Epistemic separation.** Observed facts (evaluations), human preferences (feedback
  events), inferred hypotheses (learnings, candidate hypotheses) and, later, validated
  principles are distinct record kinds and are never merged.
- **Evidence-linked, versioned knowledge.** A learning names the evidence it came from,
  carries a version, and is superseded by a new row, not updated in place.
- **Raw evidence is permanent.** Consolidation adds records that point at evidence. It
  never deletes or replaces original observations.

The four memory kinds map onto what will exist: working memory is the context assembled
for a job; episodic memory is the ledger; semantic memory is learnings and principles;
archival memory is artifacts and stored provider output.

## Left to the future milestone

Task-specific retrieval, consolidation, contradiction and staleness detection, and
evaluation of relevance, retention and token efficiency.

## Not introduced in this phase

Vector databases, summarization services, knowledge graphs, additional AI invocations, a
retrieval engine.

## Consequences

- The seams cost a few columns and one interface, built in M2 and M6.
- The layer's own design is open and will need its own ADR, which may supersede this one.
