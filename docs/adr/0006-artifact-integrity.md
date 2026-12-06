# ADR 0006 — Artifact integrity: atomic writes, verification, recovery

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0001 (local artifact storage behind a replaceable interface; never overwrite); Requirement 0003, amendment 4; plan section "Artifact integrity"

## Context

Candidate files live on the filesystem; their records live in PostgreSQL. The two cannot
be updated in one transaction, so a crash can leave them disagreeing.

## Decision

- Storage sits behind one interface (`ArtifactStore`). One implementation is planned:
  the local filesystem.
- **Atomic writes:** content is written to a temporary file in the destination volume,
  flushed, hashed, then renamed to a content-addressed path derived from its SHA-256.
  Writing identical content again changes nothing.
- **Ordering:** the file is durable before its row is inserted. A crash can leave a file
  without a row, never a committed row whose file was never written.
- **Verification:** every read recomputes the SHA-256 and fails on mismatch.
- **Recovery:** a verify command and a worker-start check compare both sides. A row with a
  missing or mismatched file is recorded as MISSING or CORRUPT, the candidate is flagged
  and the experiment paused. A file without a row is an ORPHAN_FILE, removed only by an
  explicit cleanup command after a grace period. Nothing is regenerated silently, because
  that would need another provider invocation.
- Artifact paths come from agent output and are untrusted. Only plain relative paths that
  mean the same on Windows, macOS and Linux are accepted.

## Consequences

- Directory flush is unavailable on Windows, and Node's file flush on macOS does not force
  the drive to write through. These limits are documented, not hidden.
- Findings are appended to an integrity log, so corruption is visible in the ledger.
