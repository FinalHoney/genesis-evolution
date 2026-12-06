# ADR 0010 — Knowledge authority and development continuity

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0005 (Development continuity requirements); Requirement 0003, amendment 5; plan section "Context integrity and knowledge continuity"

## Context

Genesis is being built largely by AI agents across many sessions. Conversations are lost,
summaries drift, and a confident summary can quietly replace what the founder actually
said. Development must not depend on any one conversation, model, session or machine.

## Decision

**The repository is the only source of truth.** Anything that exists only in a
conversation or an assistant's private memory is treated as unknown.

**Five authority classes.** Every document states its class and status in a short header.

| Class | What | Where |
| --- | --- | --- |
| 1 | Founder-approved requirements, verbatim | `docs/requirements/` |
| 2 | Accepted architectural decisions | `docs/adr/` |
| 3 | Verified implementation evidence | Code, tests, `docs/STATUS.md` |
| 4 | Approved plans | `docs/plans/` |
| 5 | Historical AI suggestions: handoffs, summaries, drafts, session plans, assistant memory | `docs/handoffs/`, anything marked Draft |

- Intent and state are separate. Classes 1, 2 and 4, in that order, decide what Genesis
  should be. Class 3 decides what it currently is and outranks any document's claim about
  the current state.
- A lower class never overrides a higher one. A conflict is written to
  `docs/OPEN_QUESTIONS.md`, the affected work stops, and the founder resolves it.
- Evidence that contradicts a requirement is a defect or an open question. It does not
  change the requirement.
- Founder directives are recorded verbatim and never edited afterwards.
- AI-written documents are Draft until the founder approves them. A summary cites its
  sources or carries no authority.

**Session initialization.** Read a fixed start set (`START_HERE.md`, `CONTEXT_INDEX.md`,
the latest handoff, `docs/STATUS.md`); verify it against the working tree and the tests;
find the next authorized action or stop and ask; then load only what the index routes to.

**Session handoff.** One append-only file per session and per milestone boundary, recording
the authorization worked under, completed changes with commits, decision rationale, actual
test results with unverified claims listed separately, unresolved issues, and the next
authorized action.

**Maintenance.** Documentation is updated at every milestone boundary and material
architectural change. Accepted ADRs are superseded, never rewritten. Entry points have
size limits. `npm run docs:check` enforces the structure.

## Consequences

- More documents to maintain. The start set, task routing and size limits contain the cost
  but do not remove it.
- The protocols are unproven until a fresh session uses them (OQ-011). The check shows the
  documents are well-formed, not that they are sufficient.
