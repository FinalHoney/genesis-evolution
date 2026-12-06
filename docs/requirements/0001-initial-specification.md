# Requirement 0001 — Initial specification

- Authority class: 1 (Founder-approved requirement)
- Status: In force, as amended by 0002 to 0005
- Date received: 2026-12-06
- Origin: Founder's opening message of the planning session
- Recorded by: AI agent, verbatim. Do not edit the quoted text.

The text below is the founder's message exactly as given. A planning-mode marker that
preceded it in the chat tool has been left out; it was not part of the content.

````text
# GENESIS — Phase 0/1: Subscription Bridge and Kernel

## Objective
Build the initial infrastructure for Genesis, an independent adaptive intelligence and digital evolution platform.

Genesis must conduct persistent, measurable, reproducible experimental cycles using external AI agents while retaining its own evolutionary state, knowledge, feedback, evaluation infrastructure and intellectual property.

The immediate objective is one complete, human-guided evolutionary cycle, not a fully autonomous intelligence platform.

## Architecture
Use a local-first TypeScript modular monolith with a separate worker process.

- Next.js App Router, React, Tailwind CSS for the future Control Centre.
- Node.js 22+ supported LTS runtime.
- PostgreSQL and Drizzle ORM.
- Zod for runtime validation.
- npm workspaces.
- Docker Compose for local infrastructure.
- Vitest for unit and integration testing.
- Playwright for subsequent browser evaluation.
- Git for source versioning.
- Local artifact storage behind a replaceable storage interface.
Defer Temporal, Redis, Kubernetes, pgvector, dedicated model APIs, fine-tuning and distributed microservices unless justified by an actual architectural requirement.

## Provider bridges
Implement provider-agnostic contracts supporting:

- Codex CLI through official ChatGPT account authentication.
- Google Antigravity CLI through its supported headless subagent interface.
- GitHub Copilot CLI or official Copilot SDK through authenticated GitHub access.
- A deterministic mock provider for automated tests.
Treat these as bounded agent execution providers, not raw inference proxies.

Validate installed CLI capabilities and consult current official documentation before implementing command arguments, output parsers or SDK integrations.

Each adapter must support:

- Availability and authentication checks.
- Structured task input.
- Execution timeout.
- Cancellation.
- Output and error capture.
- Runtime schema validation.
- Usage reporting where exposed by the provider.
- Explicit failure classification.
- Working-directory isolation.
Use subprocess argument arrays rather than interpolated shell commands.

Never extract subscription credentials, use undocumented authentication endpoints, bypass usage restrictions, automate browser login interfaces or silently fall back to paid APIs.

## Persistent experiment lifecycle
Implement a PostgreSQL-backed state machine and durable job queue supporting:

QUEUED → PLANNING → GENERATING → EVALUATING → AWAITING_FEEDBACK → LEARNING → COMPLETED.

Support PAUSED, FAILED and CANCELLED states where appropriate.

Implement transactional job claiming, recoverable leases, stale-worker fencing, bounded retries, idempotency keys and restart reconciliation.

Handle uncertainty around interrupted external agent invocations explicitly. Do not assume external calls are exactly-once.

Feedback must be a persistent, explicit event that can resume an awaiting experiment.

Do not infer approval from silence.

## Evolutionary requirements
Every candidate must have a stable identifier, associated generation, parent relationships, source hash, provider provenance, hypothesis and evaluation results.

Distinguish subjective human preferences from objective technical measurements.

Initially support a maximum of three candidates per generation, with two refinement candidates and one exploratory candidate.

Allow a maximum of one repair attempt per candidate.

Never overwrite previous candidates.

Record both successful and unsuccessful outcomes.

## Security and cost boundaries
Operate locally and bind services to loopback by default.

Keep provider credentials outside generated-code execution environments.

Generated code must not access unrelated repositories, host secrets, the Docker socket or unrestricted host resources.

Disable network access inside candidate evaluation environments unless specifically required and approved.

Use protected evaluation assets that candidate-generation agents cannot modify.

Require human authorization for changes to the core orchestrator, evaluation policy, permissions or budget limits.

Set a default concurrency of one experiment.

Disable automatic paid fallback and pause when quotas or authorization cannot be established.

Do not invoke real subscription providers during automated tests.

## Initial domain
Project 001: responsive UI component evolution.

The initial experimental domain is navigation components for small-business websites.

However, domain-specific logic must remain separate from the Genesis Kernel.

Provide domain contracts for candidate specifications, evaluation fixtures, scoring, trait extraction and artifact production.

## Development order

1. Produce the architecture and implementation plan.
2. Establish repository structure and documentation.
3. Configure PostgreSQL and database migrations.
4. Implement provider contracts and deterministic mock provider.
5. Implement and independently validate each subscription bridge.
6. Implement persistent job execution and state transitions.
7. Implement lineage, artifact persistence and explicit feedback recording.
8. Add a minimal local review interface or CLI for submitting feedback.
9. Demonstrate that feedback changes the inputs to a subsequent generation.
10. Add isolated candidate evaluation only after the foundational controls pass.

## Acceptance criteria
The initial implementation is accepted only when:

- PostgreSQL persistence works.
- The worker executes a deterministic mock experiment end to end.
- All state transitions are persisted.
- Worker termination and restart are tested.
- Duplicate job execution cannot corrupt the ledger.
- A generation can enter AWAITING_FEEDBACK and remain there without consuming provider resources.
- Explicit human feedback is persisted and incorporated into a subsequent generation's inputs.
- Candidate lineage survives restarts.
- Provider failures and quota exhaustion are handled without uncontrolled retries.
- No real provider usage occurs during automated tests.
- Actual test results are distinguished from unverified claims.

## Documentation
Create START_HERE.md, PRODUCT.md, ARCHITECTURE.md, AGENTS.md and initial architecture decision records.

Maintain a concise implementation status document distinguishing implemented, tested and planned capabilities.

## Execution instruction
Begin in planning mode.

Critically assess this specification, identify contradictions and unnecessary complexity, and propose a bounded implementation sequence.

Do not start building advanced features before the core acceptance criteria have been addressed.

Do not modify unrelated projects, purchase services, deploy publicly or enable additional paid API usage.

Favor robust interfaces and demonstrated end-to-end functionality over speculative abstraction.
````
