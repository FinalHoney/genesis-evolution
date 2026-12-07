# Start here

- Authority class: 4 (Derived from the approved plan; AI-written)
- Status: Current
- Last updated: 2026-12-06

Genesis Evolution is an independent adaptive intelligence and digital evolution platform. It runs
persistent, measurable, reproducible experimental cycles using external AI agents, while
keeping its own evolutionary state, knowledge, feedback and evaluation infrastructure.

The current goal is narrow: **one complete, human-guided evolutionary cycle**, proven on a
deterministic mock provider, with a durable and auditable record.

## The rule that matters most

**The repository is the only source of truth.** Conversations, AI summaries, session plans
and assistant memory are not. If something is not written here, treat it as unknown.

## Authority classes

Every document states its class in its header. A lower class never overrides a higher one.

| Class | What | Where |
| --- | --- | --- |
| 1 | Founder-approved requirements, verbatim | [docs/requirements/](docs/requirements/README.md) |
| 2 | Accepted architectural decisions | [docs/adr/](docs/adr/README.md) |
| 3 | Verified implementation evidence | Code, tests, [docs/STATUS.md](docs/STATUS.md) |
| 4 | Approved plans | [docs/plans/](docs/plans/PHASE_0_1.md) |
| 5 | Historical AI suggestions: handoffs, summaries, drafts | [docs/handoffs/](docs/handoffs/TEMPLATE.md), anything marked Draft |

- Classes 1, 2 and 4, in that order, say what Genesis Evolution **should be**.
- Class 3 says what Genesis Evolution **currently is**, and outranks any document's claim about that.
- If two sources conflict, write it in [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md),
  stop the affected work, and ask the founder.

## Reading order

Read these four, in order. Do not read everything.

1. This file.
2. [CONTEXT_INDEX.md](CONTEXT_INDEX.md): the current state, and which documents your task needs.
3. The latest handoff, linked from the index.
4. [docs/STATUS.md](docs/STATUS.md): what is implemented, what is tested, what is only planned.

Then open only what the index routes you to.

AI agents: [AGENTS.md](AGENTS.md) is binding. Read it before changing anything.

## Check the repository yourself

Documents can be wrong. Verify before you trust them.

```
npm ci
npm run check
```

`npm run check` runs the type-check, the tests and the documentation consistency check.
Compare what you see with [docs/STATUS.md](docs/STATUS.md). Setup for each operating
system is in [docs/setup/](docs/setup/WINDOWS.md).

## Layout

```
packages/platform     operating-system behaviour behind one interface
packages/kernel       domain contracts, storage contract, configuration, database (M2)
packages/kernel/migrations  versioned SQL migrations (Drizzle)
packages/providers    provider contract, fail-closed invocation, mock, subprocess runner
scripts/              portable Node scripts (documentation check, db:init, test:db)
docker-compose.yml    local PostgreSQL, loopback only
docs/                 requirements, decisions, plans, status, handoffs, setup
```

Planned and not yet present: `packages/domain-ui-nav`, `apps/worker`, `apps/cli`.
