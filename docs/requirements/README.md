# Founder requirements

- Authority class: 1 (Founder-approved requirements)
- Status: In force
- Last updated: 2026-12-06

This directory holds the founder's directives, verbatim. It is the highest authority on
what Genesis should be.

## Rules

- Records are append-only. A directive is never edited or paraphrased after it is recorded.
- A new directive gets the next number. If it changes an earlier one, it says so, and the
  earlier record stays as it was.
- Agents record a directive on the day it is given, with its date and origin.
- Only the founder may add or change requirements. An agent that believes a requirement
  should change writes to [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md) and stops the affected work.
- Summaries, plans and ADRs cite these records. Where they disagree with a record, the
  record governs.

## Records

| No. | Subject | Date | File |
| --- | --- | --- | --- |
| 0001 | Initial specification: Phase 0/1, subscription bridge and kernel | 2026-12-06 | [0001-initial-specification.md](0001-initial-specification.md) |
| 0002 | Five decisions confirmed before planning | 2026-12-06 | [0002-confirmed-decisions.md](0002-confirmed-decisions.md) |
| 0003 | Review amendments and M0/M1 authorization | 2026-12-06 | [0003-review-amendments.md](0003-review-amendments.md) |
| 0004 | Cross-platform development | 2026-12-06 | [0004-cross-platform.md](0004-cross-platform.md) |
| 0005 | Context integrity and long-term knowledge continuity | 2026-12-06 | [0005-context-integrity.md](0005-context-integrity.md) |
| 0006 | Private GitHub repository `FinalHoney/genesis-evolution` | 2026-12-06 | [0006-private-github-remote.md](0006-private-github-remote.md) |
| 0007 | Local rename recovery and continuity validation at the M1 gate | 2026-12-06 | [0007-rename-recovery.md](0007-rename-recovery.md) |
| 0008 | M1 provider audit corrections and deferred M4 findings | 2026-12-06 | [0008-m1-audit-corrections.md](0008-m1-audit-corrections.md) |
| 0009 | M2 authorization and external Linux review evidence | 2026-12-06 | [0009-m2-authorization.md](0009-m2-authorization.md) |
| 0010 | Session-only exception to install M2 prerequisites | 2026-12-06 | [0010-m2-install-exception.md](0010-m2-install-exception.md) |
| 0011 | M2 audit corrections; ADR 0012 accepted in principle | 2026-12-06 | [0011-m2-audit-corrections.md](0011-m2-audit-corrections.md) |

## Approvals

| Date | What was approved | Scope |
| --- | --- | --- |
| 2026-12-06 | [Phase 0/1 plan](../plans/PHASE_0_1.md), revision 5 | M0 and M1 only. Stop at the gate, report actual test results, and wait before M2. |
| 2026-12-06 | Private remote ([0006](0006-private-github-remote.md)) | Add `FinalHoney/genesis-evolution` as `origin` and push the history of `main`. |
| 2026-12-06 | M2 ([0009](0009-m2-authorization.md)) | M2 only. Stop at the M2 review checkpoint. |
| 2026-12-06 | Prerequisite installs ([0010](0010-m2-install-exception.md)) | One session only: install what M2 needs (Docker Desktop and its WSL 2 dependency). |

## Standing prohibitions drawn from these records

These apply until the founder says otherwise. The records are the authority; this list is
a convenience.

- No live AI provider invocations without asking first, and never from automated tests.
- No installing Docker Desktop or other system software on the founder's behalf.
- No purchases, public deployment, or additional paid API usage or billing.
- No Git remote other than the authorized private `origin` (0006), no public repository,
  and no push beyond what 0006 covers until OQ-014 is answered.
- No changes to unrelated projects or anything outside this repository. This includes the
  founder's existing `FinalHoney/genesis` repository.
- No remote networking, distributed workers, cloud infrastructure or database
  synchronization during M0/M1.
- No vector databases, summarization services, knowledge graphs, extra AI invocations or
  retrieval engine during this phase.
