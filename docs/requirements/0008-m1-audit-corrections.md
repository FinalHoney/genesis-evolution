# Requirement 0008 — M1 independent audit corrections

- Authority class: 1 (Founder directive, verbatim)
- Status: Session-specific authorization at the M1 gate
- Date received: 2026-12-06
- Origin: Founder's M1 independent audit request

````text
# Genesis Evolution — M1 independent audit corrections
The project rename and fresh-session recovery have been completed successfully.

Authorization is now granted to investigate and repair the following three independently reproduced M1 defects in `packages/providers/src/invoke.ts`:

1. Cancellation during asynchronous authentication or other preflight operations can still result in provider execution.
2. The execution timeout backstop does not cover availability, authentication or restriction verification. An unresponsive preflight operation can hang indefinitely.
3. A malformed raw adapter response missing enforcement or violation fields causes an uncontrolled TypeError instead of a classified provider failure.
Independently reproduce each defect before modifying the implementation.

Implement bounded preflight operations, cancellation enforcement throughout initialization and immediately before execution, and runtime validation of raw provider response envelopes with conservative classification of uncertain outcomes.

Add regression tests demonstrating that each original defect is detected and corrected.

Do not weaken existing permission restrictions, subprocess safeguards or invocation guards.

Record the following deferred findings for M4:

- File/directory prefix collisions in artifact paths.
- Unicode normalization collisions across filesystems.
- Additional Windows reserved device-name variants.
Run the complete type-check, test suite and documentation consistency check.

Update STATUS.md, OPEN_QUESTIONS.md, CONTEXT_INDEX.md and the session handoff as appropriate.

Commit the verified corrections locally.

Stop at the M1 review gate. Do not begin M2, invoke real providers, install system software, create a remote repository, push changes or enable additional billing.
````
