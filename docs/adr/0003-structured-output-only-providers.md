# ADR 0003 — Providers are structured-output-only bounded agents that fail closed

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (Provider bridges, Security and cost boundaries); Requirement 0002, decisions 2, 3 and 5; Requirement 0003, amendment 3; plan section "Provider contract"

## Context

Provider CLIs (Codex, Antigravity, Copilot) are agents that can run shell commands, write
files and use the network with the user's own credentials. There is no container isolation
in this phase. Navigation components are a few small files, so an agent can return them as
data. The review stated that working-directory isolation and prompt instructions are not
security boundaries.

## Decision

- A provider is a bounded agent execution provider with one contract: `checkAvailability`,
  `checkAuth`, `verifyRestrictions`, `execute`.
- Every task carries a required restriction profile: no shell execution, no file writes,
  no network access, no external tool servers. A task that omits any of them is rejected.
- Agents return schema-validated JSON. Genesis writes the artifacts.
- Each adapter must map every restriction to a documented, per-invocation control of its
  CLI or SDK and confirm the installed version supports it. Otherwise it reports
  `RESTRICTION_UNENFORCEABLE` and the provider is not started.
- An adapter never edits the user's global provider settings to obtain a restriction.
- Output is discarded (`RESTRICTION_VIOLATION`) if the run was not actually restricted or
  the agent was observed acting outside the profile.
- All of this is enforced in one place, `invokeProvider`, not left to each adapter.
- Real provider programs are refused unless `GENESIS_ALLOW_REAL_PROVIDERS=1`, and always
  refused while tests run. Each live validation run needs the founder's go-ahead.
- Subprocesses are started with argument arrays and an explicit minimal environment. API
  keys in the host environment are not passed on, so a CLI cannot fall back to paid usage.
- Failure classes and what the kernel may do: retry (`TIMEOUT`, `PROVIDER_ERROR`,
  `INVALID_OUTPUT`), pause (`UNAVAILABLE`, `AUTH_REQUIRED`, `QUOTA_EXHAUSTED`,
  `RATE_LIMITED`, `RESTRICTION_UNENFORCEABLE`, `RESTRICTION_VIOLATION`), block
  (`OUTCOME_UNKNOWN`), stop (`CANCELLED`).

## Consequences

- A provider with no adequate per-invocation control is unavailable to Genesis. This is
  only knowable when each bridge is written against current documentation in M9 (OQ-007).
- The empty working directory and minimal environment are defence in depth only.
- Weakening the profile is a permission change and needs founder authorization.
