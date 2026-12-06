# Requirement 0005 — Context integrity and long-term knowledge continuity

- Authority class: 1 (Founder-approved requirement)
- Status: In force
- Date received: 2026-12-06
- Origin: Founder's message during planning, after the third version of the Phase 0/1 plan
- Recorded by: AI agent, verbatim. Do not edit the quoted text.

The text below is the founder's message exactly as given. A planning-mode marker that
preceded it in the chat tool has been left out; it was not part of the content.

````text
## Additional architectural requirement — Context integrity and long-term knowledge continuity
Genesis must explicitly account for context rot across both its development lifecycle and its internal evolutionary processes.

Development must not depend on any single AI conversation, model, session history or development machine.

### Development continuity requirements for M0/M1

- Establish a repository-authoritative knowledge structure with VISION.md, CONTEXT_INDEX.md, ROADMAP.md, OPEN_QUESTIONS.md and a lightweight session handoff mechanism.
- Define a clear hierarchy distinguishing founder-approved requirements, accepted architectural decisions, verified implementation evidence, approved plans and historical AI suggestions.
- Define a session initialization protocol in START_HERE.md and AGENTS.md that enables a fresh AI agent to reconstruct the relevant project context without prior conversation history.
- Define a session handoff protocol recording completed changes, decision rationale, actual test results, unresolved issues and the next authorized action.
- Require documentation updates at milestone boundaries and material architectural changes.
- Preserve superseded architectural decisions rather than silently overwriting their history.
- Avoid loading every documentation file into every agent session. Retrieve context relevant to the current task.
- Ensure historical conversations and generated summaries cannot silently override explicit founder-approved requirements.

### Internal evolutionary context requirements
Preserve the architectural ability to introduce a dedicated Context Management Layer in a future milestone.

This layer should eventually support:

- Working, semantic, episodic and archival memory.
- Task-specific context retrieval and bounded context assembly.
- Versioned, evidence-linked knowledge consolidation.
- Separation of observed facts, human preferences, inferred hypotheses and validated principles.
- Contradiction and stale-knowledge detection.
- Context provenance and reproducible generation input snapshots.
- Evaluation of context relevance, retention and token efficiency.
Raw historical evidence must remain available. Consolidated summaries must not become irreversible replacements for original observations.

### Scope control
Implement only the lightweight development documentation and continuity protocols during M0/M1.

Do not introduce vector databases, automated summarization services, knowledge graphs, additional AI invocations or a full retrieval engine during this phase.

Document the future Context Management Layer through an ADR.

Retain all previously approved architecture, cross-platform requirements, milestone boundaries and security constraints.

Add a future acceptance test demonstrating that a fresh agent session can reconstruct the current project state and continue an authorized task using repository documentation and implementation evidence alone.
````
