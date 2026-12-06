# Genesis — Phase 0/1 plan: Kernel first, then subscription bridges

- Authority class: 4 (Approved plan)
- Status: Approved by the founder on 2026-12-06
- Authorization: M0 and M1 only; stop at the gate before M2
- Sources: [docs/requirements/](../requirements/README.md)

Revision history (earlier text is preserved in the requirement records it cites):

| Revision | Date | Change | Source |
| --- | --- | --- | --- |
| 1 | 2026-12-06 | Initial plan, after five confirmed decisions | Requirements 0001, 0002 |
| 2 | 2026-12-06 | Five review amendments; scope limited to M0/M1 | Requirement 0003 |
| 3 | 2026-12-06 | Cross-platform support and deployment topology | Requirement 0004 |
| 4 | 2026-12-06 | Context integrity and knowledge continuity | Requirement 0005 |
| 5 | 2026-12-06 | Approved; copied into the repository | Founder approval |

This plan was written by an AI agent and approved by the founder. Where it disagrees with
a founder requirement, the requirement governs and the disagreement is an open question.

## Problem and approach

Build the smallest system that completes one human-guided evolutionary cycle with a
durable, auditable ledger: generate candidates, evaluate them, wait for explicit human
feedback, learn from it, and feed that into the next generation.

Approach: a TypeScript modular monolith (npm workspaces) with a separate worker process,
PostgreSQL as both ledger and job queue, and a CLI for review. The kernel is proven end to
end on a deterministic mock provider before any real provider bridge is written, because
no acceptance criterion depends on a real provider.

## Status and authority

- Approved in principle after independent architectural review, subject to the five
  amendments below, which are incorporated throughout this document.
- A further cross-platform and deployment-topology requirement is incorporated in its own
  section below. It does not change the milestones or the M0/M1 gate.
- A context-integrity and knowledge-continuity requirement is incorporated in its own
  section below. In M0/M1 it adds documentation and protocols only.
- **Current authorization: M0 and M1 only.** Tests are run and actual results reported
  before any database provisioning in M2.
- Not permitted: live AI provider invocations, installing Docker Desktop, enabling
  additional billing, or modifying unrelated repositories.
- This file is the authoritative copy of the plan. It was copied into the repository as
  the first action of M0. Any copy held in an AI tool's session storage is class 5.

## Verified environment (2026-12-06)

| Item | State |
| --- | --- |
| Workspace (Windows x64 desktop, the only machine inspected) | Empty, not a git repository |
| Node 22.18, npm, git 2.51, WSL, winget | Present |
| Docker, PostgreSQL | Not installed |
| Codex CLI (`codex`), Antigravity CLI (`agy`) | Not installed |
| Copilot | Only a VS Code shim on PATH (file version 0.1.2); behaviour as the full Copilot CLI is unverified |

Documented headless interfaces (from official docs, not yet exercised locally):
- Codex: `codex exec` with `--json` (JSONL events), `-o`, `-C`, `--sandbox`; `codex login status` exits 0 when signed in.
- Antigravity: `agy -p` with `--output-format json|stream-json`, `--json-schema`, `--print-timeout`; usage in the result event; uses cached credentials.
- Copilot: `copilot -p` with `--allow-tool` / `--deny-tool`; unapproved tool requests are denied in non-interactive runs.

## Decisions confirmed with the user

1. PostgreSQL via Docker Compose. The user installs Docker Desktop; I do not install it.
2. Kernel on the mock first, then all three bridges. Bridges without an installed, signed-in CLI are built from documentation, tested against recorded fixtures, and labelled UNVALIDATED.
3. Agents are structured-output only: no shell or write tools. Genesis writes the artifacts.
4. CLI only for review. Next.js, React, Tailwind and Playwright are deferred.
5. Live provider invocations: at most one minimal prompt per provider, and I ask before each run.

## Review amendments (binding)

1. **Transactional concurrency limit.** The global experiment concurrency limit is enforced
   inside the claim transaction. `FOR UPDATE SKIP LOCKED` only prevents two workers taking
   the same job; it does not bound how many experiments run. Simultaneous-worker
   integration tests are required.
2. **OUTCOME_UNKNOWN is never retried automatically.** Another potentially billable
   invocation requires an explicit, recorded reconciliation or human authorization.
3. **Structured-output-only is enforced by supported provider controls.** Working-directory
   isolation and prompt instructions are not security boundaries. Adapters fail closed
   when the required restrictions cannot be enforced.
4. **Artifact integrity.** Atomic writes, SHA-256 verification, and recovery procedures for
   disagreement between PostgreSQL records and filesystem artifacts.
5. **The repository is authoritative.** The finalized plan lives at
   `docs/plans/PHASE_0_1.md`, not in Copilot session storage.

## Cross-platform and deployment topology (binding)

Targets: Windows x64, macOS ARM64 and x64, and Linux. Development happens on a Windows
desktop and a MacBook; production is eventually Linux.

### Portability rules

- Shared code is platform-agnostic. The kernel, provider contracts, mock, adapters' parsing
  logic and the domain plugin contain no operating-system branches.
- Everything platform-specific sits behind one internal package, `packages/platform`, with
  a single interface and `win32` and `posix` implementations:
  - executable discovery (PATH, and PATHEXT and npm `.cmd` shim resolution on Windows);
  - subprocess spawning with argument arrays, never a shell;
  - process-tree termination, reporting whether termination was confirmed;
  - filesystem durability (file flush, directory flush where the OS supports it, rename
    semantics).
- No hardcoded absolute paths or drive letters. Paths are built with `node:path`, temporary
  locations with `node:os`, and locations come from environment-based configuration
  validated with Zod.
- npm scripts are portable: they call Node-based tools or small Node scripts only. No
  PowerShell, no Bash-only syntax, no inline environment-variable assignment.
- Node is pinned: `engines` in `package.json`, `.nvmrc` and `.node-version` set to the
  tested version, and `engine-strict` in `.npmrc`. `package-lock.json` is committed.
- Line endings are normalized to LF through `.gitattributes`, with an `.editorconfig`.
- Docker Compose (M2) uses the official multi-architecture Postgres image with no
  `platform` pin, so it runs natively on x64 and ARM64.
- Setup is documented separately in `docs/setup/WINDOWS.md`, `MACOS.md` and `LINUX.md`.

### Testing and compatibility claims

- Platform implementations are injected, so they are testable in two layers:
  - pure-logic tests (path resolution against a fake filesystem and environment, shim
    parsing, termination command construction) that run on every OS;
  - real-process tests that run only on the matching OS and are reported as skipped
    elsewhere.
- The fake CLI is a Node script launched through `process.execPath`, so the same suite is
  portable. Provider adapters are tested from recorded output fixtures and do not depend
  on the host OS.
- `docs/STATUS.md` carries a platform matrix. An OS is marked tested only after the suite
  has actually run on it. After M0/M1 that will be Windows x64 only; the `posix`
  implementation, the macOS and Linux setup guides and lockfile behaviour on those systems
  will be labelled written but untested.

### Repository and secrets

- The repository is prepared for private GitHub synchronization: `main` branch, clean
  ignore rules, no machine-specific paths in committed files. **No remote is added,
  created or pushed without explicit authorization.**
- Never committed: credentials, `.env` files (only `.env.example`), runtime artifacts,
  database files and volumes, provider authentication state, agent working directories,
  logs, build output.
- Provider authentication state stays in each provider's own location in the user profile
  and is never copied into the repository or the Genesis data directory.

### One authoritative host, many clients

- Exactly one authoritative Genesis execution host runs the worker and holds the
  authoritative database, artifact store and provider credentials. Experimental state is
  never synchronized through Git; only source code is.
- Other machines are development or review clients. A development machine runs its own
  database with the mock provider.
- **Environment isolation (implemented in M2 and M3).** Configuration declares a role:
  `development`, `test` or `authoritative`. Each database is stamped with its role and an
  instance id when created. The worker and CLI refuse to run when the configured role and
  the stamp disagree, tests run only against databases they create themselves, and
  destructive commands refuse the authoritative role. There is no default connection
  string that could point at the authoritative database.
- **Client boundary.** The CLI is a thin layer over kernel application services (commands
  and queries). A network transport for remote review can later be placed at that boundary
  without changing the kernel. Feedback events record author and origin, and are already
  idempotent, which remote submission will need.
- **Not built in M0/M1, and not without a further decision:** remote networking,
  distributed workers, cloud infrastructure, database synchronization. Until a host is
  designated, no authoritative instance exists and every environment is `development`.

## Context integrity and knowledge continuity (binding)

Development must not depend on any single AI conversation, model, session history or
machine. Whatever is needed to continue the work is in the repository; anything that is
only in a conversation or in a tool's private memory is treated as unknown.

### Authority classes

Every document states its class and status in a short header.

| Class | What it is | Where it lives | Who may change it |
| --- | --- | --- | --- |
| 1. Founder-approved requirements | The founder's own directives and approved vision | `docs/requirements/` (verbatim, dated, append-only); `docs/VISION.md` once approved | The founder only |
| 2. Accepted architectural decisions | ADRs with status Accepted | `docs/adr/` | A new ADR that supersedes; never an in-place rewrite |
| 3. Verified implementation evidence | Code, tests, and recorded results with command, commit, OS and date | The source tree; `docs/STATUS.md` | Whoever runs the verification, recording what was actually run |
| 4. Approved plans | Plans the founder approved | `docs/plans/` | Revision with the earlier text preserved |
| 5. Historical AI suggestions | Handoffs, summaries, drafts, review notes, conversation content | `docs/handoffs/`; anything marked Draft | Anyone; informative only |

Rules:

- **Intent and state are separate questions.** Classes 1, 2 and 4, in that order, decide
  what Genesis should be. Class 3 decides what Genesis currently is, and outranks any
  document's claim about the current state.
- A lower class never overrides a higher one. A conflict is written to
  `docs/OPEN_QUESTIONS.md`, the affected work stops, and the founder resolves it.
- When evidence contradicts a requirement or decision, that is a defect or an open
  question. It does not change the requirement.
- Agents record founder directives verbatim with date and origin. They do not paraphrase
  them into the record or edit them afterwards.
- AI-written documents are Draft until the founder approves them. A summary must cite its
  sources; a summary without sources carries no authority.
- Session plans, session todo lists and assistant memory features are class 5.

### Repository knowledge structure

Three entry points at the repository root, everything else under `docs/`:

- `START_HERE.md`: what Genesis is, the authority classes, the reading order.
- `AGENTS.md`: binding rules for AI agents, including both protocols below.
- `CONTEXT_INDEX.md`: a current-state pointer (milestone, latest handoff, next authorized
  action) and a routing table from task type to the documents that task needs, each with
  a one-line description and its class.
- `docs/VISION.md`: purpose, principles and non-goals, assembled from the founder's own
  statements with references to them. Status Draft until the founder approves it; until
  then the verbatim directives govern.
- `docs/PRODUCT.md`: what the current phase delivers.
- `docs/ROADMAP.md`: M0–M10 and later items, each with status and authorization state.
- `docs/OPEN_QUESTIONS.md`: unresolved decisions and contradictions, with what each blocks.
- `docs/requirements/`: the founder's directives, verbatim: the initial specification, the
  five confirmed decisions, the review amendments, the cross-platform requirement and
  this requirement.
- `docs/handoffs/`: one file per session, append-only, plus a template.
- `docs/adr/`, `docs/plans/`, `docs/STATUS.md`, `docs/ARCHITECTURE.md`, `docs/setup/`.

### Session initialization protocol

Defined in `AGENTS.md` as a checklist and in `START_HERE.md` as the reading order.

1. Read the fixed start set only: `START_HERE.md`, `CONTEXT_INDEX.md`, the latest handoff
   and `docs/STATUS.md`.
2. Verify instead of trusting: inspect the working tree and recent history, run the test
   command, and compare the results with what the handoff and STATUS.md claim. Record any
   discrepancy in `docs/OPEN_QUESTIONS.md` before doing other work.
3. Identify the next authorized action from the handoff and the roadmap. If none is
   recorded, stop and ask the founder.
4. Load only the documents the index routes to for that task.

### Session handoff protocol

At the end of every working session and at every milestone boundary, a new file
`docs/handoffs/YYYY-MM-DD-NN.md` is written from the template and committed with the work:

- the authorization the session worked under;
- completed changes, with commit identifiers;
- decision rationale, linking any ADR created or superseded;
- actual test results: command, OS, Node version, commit, counts of passed, failed and
  skipped, and separately anything claimed but not verified;
- unresolved issues, each also entered in `docs/OPEN_QUESTIONS.md`;
- the next authorized action, and what is explicitly not authorized.

The current-state pointer in `CONTEXT_INDEX.md` is updated to the new handoff. Verified
results are copied into `docs/STATUS.md`, which is where they gain class 3 standing.

### Maintenance rules

- Documentation is updated at every milestone boundary and at every material
  architectural change: STATUS, ROADMAP, CONTEXT_INDEX, OPEN_QUESTIONS and a handoff, plus
  an ADR for the architectural change.
- An Accepted ADR is not rewritten. A change is a new ADR; the old one is marked
  "Superseded by NNNN" and keeps its text. Plans and requirements are preserved the same
  way.
- Context is retrieved by task. Loading every document into a session is not the
  protocol. `START_HERE.md`, `AGENTS.md` and `CONTEXT_INDEX.md` have size limits so the
  start set stays small.
- A small portable check, `npm run docs:check`, verifies that required files exist, that
  every ADR has a valid status with supersession links resolving in both directions, that
  links in `CONTEXT_INDEX.md` resolve, and that the size limits hold. This is the only
  tooling added for this requirement in M0/M1.

### Future Context Management Layer (ADR only; not built in this phase)

The kernel keeps the following seams so a dedicated layer can be added later without
rewriting the ledger or the stage handlers:

- **Reproducible input snapshots.** Each generation's frozen `inputs` records a content
  hash and the identifier of every source it was assembled from (feedback events,
  learnings, parent candidates, fixture hashes, policy hash). The request sent to a
  provider is stored with its invocation.
- **A context assembly boundary.** Next-generation inputs are built behind one kernel
  interface. This phase ships a deterministic, size-bounded implementation; a later layer
  replaces it.
- **Epistemic separation.** Observed facts (evaluations), human preferences (feedback
  events), inferred hypotheses (learnings, candidate hypotheses) and, later, validated
  principles are distinct record kinds and are never merged.
- **Evidence-linked, versioned knowledge.** A learning names the evidence it was derived
  from, carries a version, and is superseded by a new row, not updated in place.
- **Raw evidence is permanent.** Consolidation adds records that point at evidence. It
  never deletes or replaces the original observations.
- The four memory kinds map onto what already exists: working memory is the context
  assembled for a job, episodic is the ledger, semantic is learnings and principles,
  archival is artifacts and stored provider output.

Left to that future milestone: retrieval, consolidation, contradiction and staleness
detection, and evaluation of relevance, retention and token efficiency. Not introduced
now: vector databases, summarization services, knowledge graphs, additional AI
invocations, a retrieval engine.

### Future acceptance test: fresh-session continuity

Recorded in `docs/ROADMAP.md` and not run in M0/M1, because it needs a new AI session.

- Setup: a fresh clone and a fresh agent session with no conversation history and no
  assistant memory, ideally on a different machine.
- The agent, using the repository alone, must state the current milestone, the last
  verified test results, the open questions and the next authorized action, and then
  carry out that action.
- Pass: the answers match the repository, the task is completed within its authorization,
  no information from outside the repository was needed, and no founder-approved
  requirement was contradicted. Any gap found is a documentation defect to fix.
- The founder decides when to run it. The start of M2 is the first natural opportunity.

## Critical assessment of the specification

Contradictions and gaps, with the resolution this plan adopts:

1. **Lifecycle scope is ambiguous.** The states end in COMPLETED, yet feedback must feed a
   "subsequent generation". Resolution: the QUEUED → … → COMPLETED lifecycle belongs to a
   *generation*. An *experiment* is the long-lived parent with its own coarse status
   (ACTIVE, PAUSED, COMPLETED, CANCELLED, FAILED).
2. **Continuation is undefined.** Resolution: each feedback submission carries an explicit
   `continue` or `stop` decision. `continue` queues the next generation; nothing proceeds
   on silence, and a per-experiment generation cap bounds the loop.
3. **"Two refinement, one exploratory" cannot apply to generation 0**, which has no
   parents. Resolution: generation 0 holds up to three `seed` candidates; later
   generations hold two `refinement` (with parents) and one `exploratory`.
4. **"One repair attempt" conflicts with "never overwrite".** Resolution: a repair is a new
   immutable candidate row pointing at the one it repairs. The database enforces at most
   one repair per candidate and at most three slots per generation.
5. **Exactly-once is not achievable for external calls.** Idempotency keys protect the
   ledger, not the provider. Resolution: write an invocation record before spawning; an
   invocation whose outcome cannot be established is recorded as OUTCOME_UNKNOWN, blocks
   its job and pauses the experiment. It is never retried automatically (amendment 2).
6. **"Pause when quotas cannot be established" assumes quota is observable.** Subscription
   CLIs do not reliably expose remaining quota. Resolution: Genesis enforces its own local
   budget (invocations per generation and per experiment), records usage only where a
   provider reports it, and pauses the experiment on quota, rate-limit or auth failures
   without retrying.
7. **Working-directory isolation is not a sandbox.** Agents run on the host with the user's
   credentials. Resolution: structured-output only, enforced through each provider's
   documented permission controls, and the adapter refuses to run if it cannot enforce
   them (amendment 3). An empty working directory and a minimal environment are kept as
   defence in depth and are not treated as a boundary.
8. **Most security requirements concern executing generated code, which this phase never
   does.** Generated files are stored as inert artifacts and checked statically. Container
   isolation, network denial and credential separation are designed in step 10, not
   claimed now.
9. **"Human authorization for core changes" has nothing to guard yet**, since nothing can
   self-modify. Resolution: record a policy/budget hash on every generation, keep
   evaluation fixtures outside any agent-writable path with hashes recorded per
   evaluation, and state the rule in AGENTS.md. No approval workflow engine.
10. **The development order puts bridges before the job engine.** Bridges are the most
    volatile and least testable part. Resolution: reordered, as confirmed.

Complexity removed or deferred:
- Next.js, React, Tailwind, Playwright: deferred until a web Control Centre is in scope.
- One job per generation stage; no priorities, scheduling or general-purpose queue features.
- One storage implementation (local filesystem) behind the interface.
- PLANNING and LEARNING are deterministic in this phase; GENERATING is the only stage that
  calls a provider. Worst case per generation is 3 candidates + 3 repairs = 6 invocations
  before bounded retries.
- Four packages and two apps, not a package per concern. The fourth, `platform`, exists
  only because OS-specific behaviour must be isolated from both the kernel and providers.

## Architecture

```
Genesis/
  package.json            npm workspaces, engines, portable scripts
  package-lock.json       committed
  .nvmrc, .node-version, .npmrc, .gitignore, .gitattributes, .editorconfig, .env.example
  docker-compose.yml      postgres (multi-arch), published on 127.0.0.1 only   [M2]
  packages/
    platform/             executable discovery, spawn, tree termination, fs durability;
                          win32 and posix implementations behind one interface
    kernel/               schema + migrations (Drizzle), state machine, job queue,
                          lineage, feedback, storage interface, domain contracts
    providers/            provider contract, mock, subprocess runner, three adapters
    domain-ui-nav/        Project 001 plugin and protected fixtures
  apps/
    worker/               separate process: claim, execute, heartbeat, reconcile
    cli/                  experiment, status, review and feedback commands
  scripts/                portable Node scripts, including the documentation check
  docs/
    VISION.md, PRODUCT.md, ARCHITECTURE.md, ROADMAP.md, OPEN_QUESTIONS.md, STATUS.md
    requirements/         founder directives, verbatim and append-only
    plans/PHASE_0_1.md    authoritative copy of this plan
    handoffs/             one file per session, plus TEMPLATE.md
    setup/                WINDOWS.md, MACOS.md, LINUX.md
    adr/
  START_HERE.md, AGENTS.md, CONTEXT_INDEX.md
```

The kernel never imports a domain package; domains are registered by name and implement
five contracts: candidate specification, evaluation fixtures, scoring, trait extraction
and artifact production.

### Data model (all append-only except job and status columns)

- `experiments`: domain, config, policy hash, status, pause reason.
- `generations`: experiment, index, state, frozen `inputs` with a content hash and the ids
  of every source they were assembled from.
- `state_transitions`: from, to, reason, actor, job id, fencing token.
- `jobs`: stage, unique idempotency key, status (including BLOCKED), attempts, max
  attempts, run-after, lease owner, lease expiry, fencing token, last error.
- `provider_invocations`: job, attempt, provider, status (STARTED, SUCCEEDED, FAILED,
  CANCELLED, OUTCOME_UNKNOWN), failure class, usage, request hash, working directory,
  the restriction profile that was enforced.
- `invocation_reconciliations`: invocation, resolution (ABANDON or AUTHORIZE_RETRY),
  author, reason. Append-only; the only thing that unblocks an OUTCOME_UNKNOWN invocation.
- `artifact_integrity_events`: artifact, finding (MISSING, CORRUPT, ORPHAN_FILE), action
  taken. Append-only.
- `candidates`: generation, slot, kind (seed, refinement, exploratory, repair), repair-of,
  hypothesis, source hash, provider provenance.
- `candidate_parents`, `artifacts` (path, sha256, storage key).
- `evaluations`: objective measurements with evaluator version and fixture hash.
- `feedback_events`: subjective human input, decision, author, idempotency key.
- `learnings`: traits and directives with a kind (hypothesis now; validated principle
  later), links to the evidence they were derived from, a version, and a supersedes
  reference. Append-only.

Objective measurements and subjective preferences live in separate tables and are never
merged into one score.

### Durability rules

- Claim with `FOR UPDATE SKIP LOCKED` inside a transaction; each claim increments the
  fencing token. Every worker write is conditional on owner and token, so a stale worker's
  writes are rejected.
- Leases are renewed by heartbeat. Reconciliation runs at worker start and periodically.
  An expired job with no in-flight invocation is requeued, or failed once attempts are
  exhausted. An expired job with a STARTED invocation is handled as below.
- Stage completion, the state transition and the next job are written in one transaction.
- **Concurrency limit.** Every claim and every reconciliation first takes one
  transaction-scoped advisory lock, so claimers are serialized. Inside that transaction
  the claimer counts the distinct experiments that currently hold a running or blocked
  job, and claims only if the job's experiment is already among them or the count is
  below the limit (default one). The check and the claim commit together.
  `SKIP LOCKED` remains only to avoid two workers taking the same job. Tested by starting
  several workers at once against several queued experiments and asserting the limit is
  never exceeded at any observed instant.
- **Uncertain invocations.** When an invocation is STARTED and its outcome cannot be
  established (worker crash, or termination of the process tree could not be confirmed),
  reconciliation marks it OUTCOME_UNKNOWN, sets its job to BLOCKED and pauses the
  experiment with that reason. No code path issues another invocation for that job until
  a row exists in `invocation_reconciliations`:
  - `ABANDON` records the candidate slot as an unsuccessful outcome and lets the
    generation continue without it.
  - `AUTHORIZE_RETRY` permits exactly one new invocation, with a new attempt number and
    working directory.
  Both are human-authored through the CLI. The rule applies to every provider, including
  the mock, so it is exercised in tests. Resuming a paused experiment does not by itself
  clear a blocked job.
- AWAITING_FEEDBACK has no job, so there is nothing to claim and no provider is called.
- Feedback submission writes the event, the transition to LEARNING and the learning job in
  one transaction, keyed for idempotency.

### Provider contract

`checkAvailability`, `checkAuth`, `verifyRestrictions`, and
`execute(task, { timeout, signal, workdir })` returning a schema-validated result,
optional usage and a failure class: UNAVAILABLE, AUTH_REQUIRED, QUOTA_EXHAUSTED,
RATE_LIMITED, TIMEOUT, CANCELLED, INVALID_OUTPUT, PROVIDER_ERROR,
RESTRICTION_UNENFORCEABLE, RESTRICTION_VIOLATION, OUTCOME_UNKNOWN.

- Retryable within a small bound, with backoff, and only when the outcome is known:
  TIMEOUT (process tree confirmed terminated), PROVIDER_ERROR, INVALID_OUTPUT.
- Pause the experiment, never retry: AUTH_REQUIRED, QUOTA_EXHAUSTED, RATE_LIMITED,
  UNAVAILABLE, RESTRICTION_UNENFORCEABLE, RESTRICTION_VIOLATION.
- Block until reconciled: OUTCOME_UNKNOWN.

**Restriction enforcement (fail closed).** The kernel passes a required restriction
profile with every task: no shell execution, no file writes, no network or URL tools, no
externally configured tool servers. Each adapter must map every item to a documented,
per-invocation control of its CLI or SDK and confirm the installed version supports it.

- `verifyRestrictions` runs before every execution. If any item cannot be mapped or
  confirmed, the adapter returns RESTRICTION_UNENFORCEABLE and does not spawn.
- An adapter never edits the user's global provider settings to obtain a restriction. If a
  provider offers only global settings, that provider is unavailable to Genesis.
- Where a provider emits an event stream, the adapter also inspects it. Any tool-use event
  outside the profile yields RESTRICTION_VIOLATION and the output is discarded. This is
  detection in addition to enforcement, not a substitute for it.
- The profile actually enforced is stored on the invocation record.
- The mock provider implements the same check and can be scripted to report that it cannot
  enforce, so the kernel's fail-closed path is tested without a real provider.
- Real adapters refuse to spawn unless an explicit opt-in environment variable is set; the
  test setup fails any attempt to spawn a real provider binary.
- A shared subprocess runner uses argument arrays, an explicit minimal environment,
  timeout, cancellation and process-tree termination. It is tested against a fake CLI
  script that emulates success, hangs, bad output and error exits.

### Artifact integrity

- **Atomic writes.** Content is written to a temporary file in the destination volume,
  flushed, hashed, then renamed to a content-addressed path derived from its SHA-256. A
  reader never observes a partial file. Writing identical content twice is a no-op.
- **Ordering.** The file is made durable first; the `artifacts` row is inserted afterwards
  inside the stage transaction. A crash can therefore leave a file without a row, but not
  a committed row whose file was never written.
- **Verification.** Every read recomputes the SHA-256 and fails on mismatch. A generation's
  artifacts are verified before EVALUATING reads them.
- **Recovery.** A verify command and a worker-start check compare both sides:
  - Row with a missing or mismatched file: recorded as MISSING or CORRUPT, the candidate is
    flagged and the experiment paused. Nothing is regenerated silently, because that would
    need another provider invocation.
  - File without a row: recorded as ORPHAN_FILE and removed only by an explicit cleanup
    command after a grace period.
  - Leftover temporary files: removed.
- Directory flush is not available on Windows; this limit is documented rather than hidden.

## Implementation sequence

Each milestone ends with passing tests, the milestone-boundary documentation updates and
a session handoff, as defined under Context integrity.

- **M0 Repository and docs.** `git init` on `main` (local only, no remote), workspaces,
  TypeScript, Vitest, pinned Node, committed lockfile, ignore and line-ending rules,
  `.env.example`. Copy this plan to `docs/plans/PHASE_0_1.md` first, with machine-specific
  paths removed. START_HERE.md and AGENTS.md at the root; docs/PRODUCT.md,
  docs/ARCHITECTURE.md and docs/STATUS.md
  with a platform matrix, the three setup guides, and ADRs 0001–0011: monolith with
  worker; PostgreSQL as ledger and queue with transactional concurrency;
  structured-output-only providers that fail closed; generation-scoped lifecycle;
  uncertain invocations and reconciliation; artifact integrity; deferred items;
  cross-platform support and platform adapters; authoritative host, environment isolation
  and remote clients; knowledge authority and development continuity; future Context
  Management Layer. Continuity documents: CONTEXT_INDEX.md, docs/VISION.md (Draft),
  docs/ROADMAP.md, docs/OPEN_QUESTIONS.md, the verbatim founder directives under
  docs/requirements/, the handoff template, and the `docs:check` script. Every document
  is kept short; ADRs are about a page each.
- **M1 Contracts and mock.** Provider and domain contracts, failure classes, restriction
  profile and `verifyRestrictions`, storage interface shaped for atomic put and verified
  get, deterministic scriptable mock provider. `packages/platform` interface with `win32`
  and `posix` implementations of executable discovery, spawning and tree termination; the
  filesystem-durability interface is defined here and implemented with the artifact store
  in M4. Subprocess runner built on the platform interface, with fake-CLI tests and the
  real-provider spawn guard. No database needed.

  **Gate: stop after M1, run the tests, type-check and `docs:check`, write the first
  session handoff, report actual results, and wait.**

- **M2 Database.** Multi-architecture Compose file, Drizzle schema, migrations, database
  role stamp and role checks, integration-test harness that creates its own databases.
  *Blocked until Docker Desktop is installed and M1 results are accepted.*
- **M3 Job engine.** Claiming, leases, heartbeat, fencing, bounded retries, idempotency,
  reconciliation, transactional concurrency limit with simultaneous-worker tests.
- **M4 Lineage and artifacts.** Candidates, parents, repairs, source hashing, objective
  evaluations, local artifact store with atomic writes, verification and recovery.
- **M5 Lifecycle and worker.** Generation state machine, stage handlers, worker process,
  pause, cancel, failure handling, budget enforcement, blocking on OUTCOME_UNKNOWN.
- **M6 Feedback and CLI.** Feedback events, deterministic learning, next-generation input
  construction behind the context assembly interface with hashed, source-linked
  snapshots, CLI commands including invocation reconciliation and artifact verify.
- **M7 Project 001 domain.** Navigation-component plugin with static, non-executing checks.
- **M8 Acceptance.** End-to-end suite mapped to each criterion, including killing and
  restarting a real worker process. STATUS.md separates tested from unverified.
- **M9 Bridges.** Copilot, Codex and Antigravity adapters, each consulting current official
  docs first and tested against recorded fixtures.
- **M10 Live validation.** One minimal prompt per installed provider, asking before each.
  Uninstalled providers stay UNVALIDATED in STATUS.md.

Also out of scope: the Context Management Layer, which gets an ADR and preserved seams
only.

Out of scope for this plan: isolated candidate evaluation (step 10 of the spec). It gets
an ADR sketch only and a separate plan once M8 passes.

## Acceptance mapping

| Criterion | Demonstrated by |
| --- | --- |
| PostgreSQL persistence works | M2 migration and round-trip tests |
| Mock experiment runs end to end | M8 full-cycle test through the worker |
| All transitions persisted | M8 asserts the complete `state_transitions` sequence |
| Worker termination and restart | M8 kills the worker mid-GENERATING and starts another: the invocation becomes OUTCOME_UNKNOWN, the experiment pauses, no new invocation occurs until an explicit reconciliation, then the cycle completes. A second case kills the worker with no invocation in flight and checks automatic recovery |
| Duplicates cannot corrupt the ledger | M3 concurrent-claim, simultaneous-worker and stale-token tests; unique constraints |
| Concurrency limit holds (amendment 1) | M3 simultaneous-worker test across several queued experiments |
| Restrictions fail closed (amendment 3) | M1 mock scripted as unable to enforce; M9 per-adapter capability tests |
| Artifacts consistent with the ledger (amendment 4) | M4 interrupted-write, corrupted-file, missing-file and orphan-file tests |
| AWAITING_FEEDBACK consumes nothing | M8 runs the worker idle and asserts zero mock invocations |
| Feedback changes the next generation | M8 compares generation 1 inputs across different feedback |
| Lineage survives restarts | M8 reads lineage after a worker restart |
| No uncontrolled retries | M5 scripted quota and failure cases; assert invocation counts and PAUSED |
| No real provider use in tests | M1 spawn guard, asserted in the suite |
| Tested versus unverified is explicit | STATUS.md, updated per milestone, including the per-OS platform matrix |
| Development cannot touch the authoritative database | M2 and M3 role-mismatch and refusal tests |
| Generation inputs are reproducible and traceable | M6 snapshot-hash and source-id tests |
| Knowledge structure is internally consistent | `docs:check`, from M0 onwards |
| A fresh session can continue from the repository alone | Future, founder-run fresh-session continuity test; not run in M0/M1 |

## Risks and open points

- **Docker is a hard prerequisite from M2.** M0 and M1 can proceed without it.
- **Subprocess behaviour differs by OS.** On Windows, npm-installed CLIs are `.cmd` shims
  that Node will not spawn without a shell, and `kill()` does not terminate a process
  tree. On POSIX, tree termination relies on process groups. Both are isolated in
  `packages/platform`; only the Windows path can be exercised in M1.
- **macOS and Linux are untested until the suite runs there.** The natural way to close
  this is running the suite on the MacBook, and later a CI matrix. CI on a private GitHub
  repository can consume paid minutes, particularly on macOS runners, so no workflow file
  is added without authorization.
- **Lockfile portability.** A lockfile generated on Windows can omit optional native
  packages for other platforms. I will inspect the lockfile for macOS and Linux entries,
  but a real install on those systems is the only proof.
- **macOS flush semantics.** Node's file flush on macOS does not force the drive to write
  through; this is documented as a durability limit rather than worked around.
- **The authoritative host is not yet designated.** This does not affect M0/M1 and must be
  decided before any real experiment is run.
- **The repository will exist on one machine only.** With no remote authorized, the
  Windows desktop holds the sole copy, so independence from a single machine is not
  achieved until the founder authorizes the private remote or copies the repository
  another way. Recorded in OPEN_QUESTIONS.md.
- **Documentation can itself cause context rot.** M0 now produces roughly thirty documents.
  The mitigations are the four-file start set, task routing through the index, size limits
  and the consistency check; they reduce the risk but do not remove it.
- **VISION.md is an AI draft until the founder approves it.** It is assembled from the
  founder's statements and marked Draft; the verbatim directives govern in the meantime.
- **The continuity protocols are untested until a fresh session uses them.** The
  consistency check proves the documents are well-formed, not that they are sufficient.
- **The Copilot shim may not be the standalone CLI.** If it is not, the Copilot bridge uses
  the official SDK or stays UNVALIDATED until the CLI is installed.
- **Orphaned provider processes after a worker crash** cannot be reliably identified.
  Fencing makes their output harmless to the ledger; the invocation is recorded as
  OUTCOME_UNKNOWN and blocks until a human reconciles it.
- **A provider may turn out to have no adequate per-invocation permission control.** Under
  amendment 3 that provider is then unavailable to Genesis rather than run with weaker
  restrictions. This is only knowable when each adapter is written against current docs
  and the installed version, so one or more bridges may end as "cannot be enforced".
- **Output schema support differs by provider.** `agy` documents `--json-schema`; for the
  others Genesis validates with Zod and classifies failures as INVALID_OUTPUT. This is
  about output shape and is separate from permission enforcement.
- CLI flags above come from documentation read today and will be rechecked against the
  installed versions before each adapter is written.
