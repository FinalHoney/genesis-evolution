# Requirement 0002 — Five decisions confirmed before planning

- Authority class: 1 (Founder-approved requirement)
- Status: In force
- Date received: 2026-12-06
- Origin: Founder's answers to a five-question form presented by the AI agent
- Recorded by: AI agent. The founder's response is verbatim; the option wording was written by the agent and selected by the founder.

## The founder's response, verbatim

````text
postgres=docker, bridges=kernel_first_all_three, agentPermissions=structured_only, reviewInterface=cli, liveValidation=agent_asks_each_time
````

## What each selection said

The form's wording is reproduced so the selections can be understood later. It is the
agent's wording, not the founder's.

| Question | Option selected | Text of the selected option |
| --- | --- | --- |
| 1. PostgreSQL provisioning | `docker` | I'll install Docker Desktop; use Docker Compose as specified |
| 2. Provider bridge scope and order | `kernel_first_all_three` | Kernel on mock first; then all three bridges, live-validating only those installed, others marked UNVALIDATED |
| 3. Agent permission model | `structured_only` | Structured output only: no shell or write tools; Genesis writes artifacts |
| 4. Review interface for this phase | `cli` | CLI only; defer Next.js, React, Tailwind and Playwright |
| 5. Live provider invocations | `agent_asks_each_time` | You may run one minimal prompt per provider, asking me before each run |

## Context given to the founder with the form

````text
1. PostgreSQL: Docker and Postgres are both absent. The spec asks for Docker Compose, and isolated evaluation (step 10) will realistically need containers anyway. Code and tests will only read DATABASE_URL, so the choice is about provisioning, not design.

2. Bridges: only a Copilot shim is installed. A bridge can only be genuinely validated against an installed, signed-in CLI. Anything else would be built from documentation and tested against recorded fixtures, and labelled UNVALIDATED.

3. Agent permissions: navigation components are a few small files, so agents could return file contents as schema-validated JSON and Genesis would write the artifacts itself. That needs no shell or write tools at all. Broader access gets riskier on a host with no container isolation.

4. Review interface: the spec names Next.js for a future Control Centre but only requires a minimal interface or CLI now.

5. Live validation: validating a real bridge means at least one real invocation, which uses subscription quota. Automated tests will never do this regardless.
````
