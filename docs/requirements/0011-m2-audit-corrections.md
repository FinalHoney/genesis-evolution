# Requirement 0011 — M2 independent audit corrections

- Authority class: 1 (Founder directive, verbatim)
- Status: Session-specific authorization at the M2 review checkpoint
- Date received: 2026-12-06
- Origin: Founder's M2 independent audit request

````text
# Genesis Evolution — M2 independent audit corrections
M2 has undergone an independent source-level review and is conditionally accepted.

The external review independently passed 12 targeted database-policy assertions and the documentation consistency check. Live PostgreSQL integration tests were not independently rerun.

Authorization is granted to complete the following narrowly scoped M2 corrections.

## 1. Connection validation
Ensure the connection URL policy and postgres.js driver interpret supported connection parameters consistently.

The independent review reproduced:

- IPv6 loopback URLs accepted by the policy but incorrectly parsed by the driver.
- Percent-encoded database names interpreted differently by the policy and driver.
- Malformed percent encoding throwing an uncontrolled URIError.
Normalize supported connection parameters or explicitly reject unsupported formats. Return controlled, sanitized errors.

Validate or restrict connection options that can change schema resolution, including search_path. Ensure database operations consistently target the intended schema.

Add regression tests.

## 2. Database initialization safety
Review and strengthen initialization safeguards:

- Refuse unstamped foreign databases containing user-created objects outside the public schema.
- Serialize competing initialization and migration operations using an appropriate PostgreSQL lock.
- Preserve fail-closed role and instance validation.
- Ensure test database cleanup cannot remove an unrelated database, and verify the expected instance identity where available.
Add targeted integration tests for the applicable failure scenarios.

## 3. Historical record integrity
Enforce immutability of generation input snapshots, input hashes, source references and other historical fields that the approved plan designates as immutable.

Permit only intended mutable status and state fields to change.

Use a new versioned migration. Do not rewrite existing applied migrations.

Add database-level regression tests.

## 4. Scope and decisions
Retain the existing M2 architecture, postgres.js, Drizzle ORM, PostgreSQL 18 and Docker Compose.

ADR 0012 is accepted in principle, subject to the above corrections.

The reported drizzle-kit development dependency advisory may remain documented for later reassessment. Do not introduce breaking dependency changes merely to clear npm audit.

Do not begin M3.

## 5. Verification
Run the complete test suite with real PostgreSQL integration tests explicitly required. Run type-check and documentation consistency checks.

Report actual results, including any remaining limitations.

Update STATUS.md, OPEN_QUESTIONS.md, CONTEXT_INDEX.md and the session handoff.

Commit verified corrections locally and stop at the M2 review checkpoint.

No live AI providers, additional billing, public deployment or unauthorized remote pushes.
````
