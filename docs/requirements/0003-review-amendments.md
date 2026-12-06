# Requirement 0003 — Review amendments and M0/M1 authorization

- Authority class: 1 (Founder-approved requirement)
- Status: In force
- Date received: 2026-12-06
- Origin: Founder's response to the first version of the Phase 0/1 plan
- Recorded by: AI agent, verbatim. Do not edit the quoted text.

````text
The implementation plan has undergone an independent architectural review and is approved in principle, subject to the following amendments:

1. Enforce the global experiment concurrency limit transactionally. FOR UPDATE SKIP LOCKED alone is insufficient. Include simultaneous-worker integration tests.

2. OUTCOME_UNKNOWN provider invocations must never be automatically retried. Require explicit reconciliation or human authorization before issuing another potentially billable invocation.

3. Enforce structured-output-only permissions through supported provider controls. Working-directory isolation and prompt instructions are not security boundaries. Fail closed when the required restrictions cannot be enforced.

4. Implement atomic artifact writes, SHA-256 verification and recovery procedures for inconsistencies between PostgreSQL records and filesystem artifacts.

5. Preserve the finalized implementation plan inside the Genesis repository at docs/plans/PHASE_0_1.md. The repository must become the authoritative source of architectural decisions rather than Copilot session storage.

Retain all previously confirmed decisions and the existing M0–M10 implementation sequence.

Proceed with M0 and M1 only. Execute the corresponding tests and report actual results before proceeding to database provisioning in M2.

Do not invoke live AI providers, install Docker Desktop, enable additional billing or modify unrelated repositories.
````
