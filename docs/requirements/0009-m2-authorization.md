# Requirement 0009 — M2 authorization

- Authority class: 1 (Founder directive, verbatim)
- Status: Session-specific authorization at the M1 gate
- Date received: 2026-12-06
- Origin: Founder's M2 authorization request

````text
# Genesis Evolution — M2 authorization
Initialize your development context using the repository's documented session initialization protocol.

M0 and M1 have passed independent architectural and source-level review. The three original M1 invocation defects were corrected and independently verified.

The founder authorizes M2 only, as defined in the authoritative Phase 0/1 implementation plan.

## Additional independent review evidence
Record that an external Linux source-level review passed 14 targeted provider invocation tests and the documentation consistency check.

The full Linux Vitest suite could not initialize because the supplied archive contained Windows-native dependencies and the external Node version was below the pinned minimum. Do not claim full Linux compatibility.

Record one additional deferred finding in OPEN_QUESTIONS.md:

Preflight availability, authentication and restriction verification responses require runtime schema validation. Malformed truthy strings such as authenticated: "false" or enforced: "false" currently permit mock dispatch.

This must be resolved and regression-tested before enabling real providers in M9. It does not block M2.

## Implementation
Implement M2 according to the authoritative plan, including:

- Docker Compose with multi-architecture PostgreSQL.
- Loopback-only database exposure.
- Drizzle ORM schema and versioned migrations.
- Explicit database instance identifiers and environment-role stamping.
- Fail-closed environment-role validation.
- Isolation of development and test databases from any future authoritative instance.
- Integration-test infrastructure using independently created test databases.
- Migration and persistence round-trip tests.
Verify that Docker Desktop is available before commencing database-dependent work.

Keep dependency additions limited to what M2 requires.

Do not implement the M3 job engine, worker lifecycle, real provider adapters, web frontend or advanced memory infrastructure.

Run the complete existing regression suite, new database integration tests, type-check and documentation consistency check.

Update the relevant status documents, context index and session handoff.

Commit the verified implementation locally and stop at the M2 review checkpoint.

Do not invoke live AI providers, enable additional billing, deploy publicly, push changes without authorization or modify unrelated repositories.
````
