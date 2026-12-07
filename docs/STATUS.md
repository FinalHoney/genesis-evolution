# Implementation status

- Authority class: 3 (Verified implementation evidence)
- Status: Current as of the M2 review checkpoint, after the M2 audit corrections
- Last verified: 2026-12-06

This document separates what was actually run from what is only written or planned. If it
disagrees with the code or the tests, the code and tests are right and this file is wrong.

## Summary

- M0, M1 and M2 are implemented and their tests pass on **Windows 11 x64 only**.
- M2 adds PostgreSQL through Docker Compose, the Drizzle schema and migrations, the
  environment stamp with fail-closed role checks, and a harness that creates its own test
  databases. Its 26 integration tests ran against a real PostgreSQL 18.7 container.
- The M2 audit corrections ([Requirement 0011](requirements/0011-m2-audit-corrections.md)) are in
  `50633b1`: one interpretation of the connection string, a pinned schema, serialized and stricter
  initialization, identity-checked test cleanup, and immutable historical columns (migration 0002).
- Nothing from M3 onwards exists: no job queue, worker, CLI, domain plugin or real provider
  bridge.
- Only the PostgreSQL persistence criterion is met; nothing that needs the worker is.
- No real AI provider has been invoked, by tests or otherwise.

## Last verified run

| | |
| --- | --- |
| Date | 2026-12-06 |
| Operating system | Windows 11 Pro, x64 |
| Node / npm | 22.18.0 / 10.9.3 |
| Tool versions | TypeScript 7.0.2, Vitest 5.1.2, Zod 4.6.7, drizzle-orm 0.45.4, postgres (postgres.js) 3.4.10, drizzle-kit 0.31.11 |
| Database | Docker Desktop 4.101.0, engine 29.10.1 (linux/amd64, WSL 2), Compose 5.8.1, image `postgres:18` = PostgreSQL 18.7 |
| Commit | `50633b1` M2 audit corrections ([handoff](handoffs/2026-12-06-05.md)); M2 `c9552d4`; M1 audit `f575b1e` |

| Command | Result |
| --- | --- |
| `npm run check` at session start (`7d1ee7e`, database tests required) | Passed: 16 files, 154 tests (M2 baseline confirmed) |
| `npm run typecheck` | 0 errors |
| `npm run check` with `GENESIS_EVOLUTION_TEST_DATABASE_URL` set and `GENESIS_EVOLUTION_REQUIRE_DB_TESTS=1` | 16 test files, **191 passed, 0 failed, 0 skipped**; `docs:check` passed |
| `npm test` without a test server | 15 files passed, 1 skipped: **165 passed, 26 skipped** (the integration tests) |
| `npm run test:db` | 3 files, **82 passed** |
| `npm run db:init` | Upgraded the existing development database in place: 3 migrations, 10 triggers, stamp unchanged |
| `npm run docs:check` | Passed |
| `npm audit` | 4 moderate, all in `drizzle-kit`'s esbuild (OQ-017) |

Tests per file:

| Tests | File | Kind |
| --- | --- | --- |
| 27 | `packages/providers/src/invoke.test.ts` | Mock provider, no processes |
| 11 | `packages/providers/src/subprocess/runner.test.ts` | Real processes (fake CLI) |
| 5 | `packages/providers/src/subprocess/spawn-guard.test.ts` | Logic |
| 7 | `packages/platform/src/win32/locator.test.ts` | Logic, in-memory filesystem |
| 4 | `packages/platform/src/win32/terminator.test.ts` | Logic, stand-in for taskkill |
| 3 | `packages/platform/src/posix/locator.test.ts` | Logic, in-memory filesystem |
| 5 | `packages/platform/src/posix/terminator.test.ts` | Logic, stand-in for signals |
| 5 | `packages/platform/src/platform.test.ts` | Logic, plus one real filesystem lookup |
| 23 | `packages/kernel/src/domain/artifact-path.test.ts` | Logic |
| 2 | `packages/kernel/src/domain/contracts.test.ts` | Test domain with the mock provider |
| 3 | `packages/kernel/src/storage/memory.test.ts` | In-memory reference store |
| 6 | `packages/kernel/src/config.test.ts` | Logic |
| 53 | `packages/kernel/src/db/policy.test.ts` | Logic: connection-string normalization, stamp and role rules |
| 3 | `packages/kernel/src/db/testing.test.ts` | Logic: test-server configuration |
| 26 | `packages/kernel/src/db/database.test.ts` | **Real PostgreSQL**, own databases; skipped without a test server |
| 8 | `scripts/docs-check.test.mjs` | Temporary directories |

**Historical baseline (`692e246`), not repeated during recovery.** Two safety-critical lines were broken on purpose, one at
a time in a single run, and then restored: the classification of an unconfirmed
termination, and the refusal to start a provider that cannot enforce a restriction. Three
tests failed, exactly the ones covering those lines. This was a one-off manual check; it
is not part of the suite.

**M2 mutation check.** The role comparison in `assertStampMatches` was disabled once and
the database tests run: 7 failed (5 policy, 2 integration), then the line was restored.

**M2 audit regressions.** The new `database.test.ts` was run once against the pre-correction
implementation (`c9552d4` policy, database, harness, no migration 0002): 16 of 26 failed, all
15 new cases plus the trigger list. Removing only the advisory lock failed both concurrency
tests. Both were restored. The three URL defects were reproduced against postgres.js 3.4.10
before the change: `[::1]` became host `[`, `%5F` stayed encoded in the driver, and malformed
encoding threw `URIError`. All one-off checks, not part of the suite.

## Platform matrix

| Platform | `npm ci` | Type-check | Logic tests | Real-process tests | Database tests | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Windows 11 x64 | Passed | Passed | Passed | Passed, `win32` implementation | Passed, PostgreSQL 18.7 in Docker Desktop (amd64) | **Tested** |
| macOS ARM64 | Not run | Not run | Not run | Not run | Not run | Untested |
| macOS x64 | Not run | Not run | Not run | Not run | Not run | Untested |
| Linux x64 / ARM64 | Not run | Not run | Partial, external: 14 targeted provider invocation tests passed | Not run | Not run | Untested. Full suite did not initialize (Windows-native dependencies in the archive, Node below the pinned minimum). Not claimed compatible |

- The Linux row records an external source-level review reported by the founder in
  [Requirement 0009](requirements/0009-m2-authorization.md). It was not run in this repository's sessions.
- The `postgres:18` image manifest lists linux/amd64 and linux/arm64/v8, among others. Only
  amd64 has run.

- No test is skipped by operating system. The real-process tests use the platform
  implementation of the system they run on, so on Windows they exercised `win32` only.
- The `posix` implementation has logic tests only (8 tests, run on Windows with stand-ins).
  Its spawner, process groups and real signal delivery have never run.
- The lockfile was generated on Windows. It lists macOS and Linux builds of the native
  packages, but `npm ci` has not been run on those systems.

## Implemented and tested

| Capability | Evidence |
| --- | --- |
| Provider contract: availability, authentication, restriction verification, execute with timeout, cancellation and working directory | `invoke.test.ts` |
| Fail-closed invocation: a provider that is unavailable, signed out, or unable to enforce a restriction is not started | `invoke.test.ts` |
| Cancellation or deadline during a preflight probe prevents execution; malformed post-execution envelopes block as unknown outcomes | `invoke.test.ts` |
| Output discarded on an observed violation, an unrestricted run, or a schema mismatch | `invoke.test.ts` |
| Unknown outcome when an adapter throws, never answers, or cannot confirm it stopped | `invoke.test.ts`, `runner.test.ts` |
| A task that weakens the restriction profile is rejected | `invoke.test.ts` |
| Working directory must be absolute, existing and empty | `invoke.test.ts` |
| Deterministic, scriptable mock provider with an invocation count | `invoke.test.ts` |
| Subprocess runner: arguments passed verbatim with no shell; exact environment; working directory; standard input; exit code; output cap | `runner.test.ts` |
| Timeout stops the whole process tree, including a grandchild, and confirms it (Windows) | `runner.test.ts` |
| Cancellation through an abort signal (Windows) | `runner.test.ts` |
| Real provider programs refused during tests even with the opt-in set; refused without the opt-in otherwise | `spawn-guard.test.ts`, `runner.test.ts` |
| Windows executable discovery: PATH and PATHEXT order, npm launcher replaced by Node plus script, other batch files refused, current directory never searched | `win32/locator.test.ts` |
| Child environment limited to start-up variables; API keys and tokens dropped | `platform.test.ts`, `runner.test.ts` |
| Domain contracts and registry, carried end to end by a test domain | `contracts.test.ts` |
| Artifact path rules for untrusted paths, portable across systems | `artifact-path.test.ts` |
| Storage contract: content-addressed, idempotent put; verified get | `memory.test.ts` |
| Configuration from environment variables; no default database; values not echoed in errors | `config.test.ts` |
| Versioned migrations create the ledger foundation (`genesis_instance`, `experiments`, `generations`, `state_transitions`) and its triggers; re-running applies nothing | `database.test.ts` |
| Persistence round trip through separate connections: JSON, hashes, source ids, ordered transitions, status update | `database.test.ts` |
| Database constraints: status and state lists, SHA-256 format, unique generation index, foreign keys | `database.test.ts` |
| `state_transitions` and the environment stamp reject UPDATE, DELETE and TRUNCATE; a second stamp row is rejected | `database.test.ts` |
| `experiments` and `generations` reject DELETE and TRUNCATE; only `status`/`pause_reason` and `state` can be updated; inputs, hashes, source ids, index, parent and timestamps are frozen, through raw SQL and Drizzle (migration 0002) | `database.test.ts` |
| Fail-closed role checks: missing, malformed, other-role or other-instance stamps refused before use; authoritative needs an explicit instance id; an authoritative database cannot be created | `policy.test.ts`, `database.test.ts` |
| Development and test reach only loopback hosts; host-redirecting URL parameters refused; connection strings not echoed | `policy.test.ts` |
| One interpretation of the connection string: IPv6 loopback unbracketed, database, user and password decoded once, malformed encoding and control characters refused with a controlled error, only `sslmode` accepted (`search_path`, `options` and others refused), driver options set explicitly | `policy.test.ts`; percent-encoded database name opened for real in `database.test.ts` |
| Operations stay in `public` even when the database defaults `search_path` to a decoy schema; a database where `public` does not resolve is refused | `database.test.ts` |
| Development and test refused against a (simulated) authoritative database, which the harness also refuses to drop | `database.test.ts` |
| Each test creates, migrates, stamps and drops its own `genesis_evolution_test_*` database; no test database left behind | `database.test.ts`, checked with `psql` after the run |
| Unstamped databases holding any user object (other schema, view, function, type, extension) are refused and left untouched | `database.test.ts` |
| Five concurrent initializations produce one stamp and one migration history; concurrent development and test initializations: exactly one role wins, the other is refused | `database.test.ts` (fails without the advisory lock) |
| Test cleanup refuses an unstamped database and a test database with another instance id | `database.test.ts` |
| Compose publishes PostgreSQL on 127.0.0.1 only: listener on 127.0.0.1:55432, connection to the LAN address refused | Manual check this session (`docker port`, `Get-NetTCPConnection`, `Test-NetConnection`) |
| Documentation consistency check | `docs-check.test.mjs`; passes on this repository |

## Written but not verified

- **POSIX process handling.** See the platform matrix.
- **Filesystem durability.** Interface only; no implementation until M4.
- **Artifact store.** Only an in-memory reference used by tests. It is not durable. Atomic
  writes and recovery do not exist yet.
- **Restriction enforcement on real providers.** Proven with the mock only. Whether Codex,
  Antigravity and Copilot offer adequate controls is unknown (OQ-007).
- **Domain contracts.** Exercised only by a small test domain (OQ-013).
- **Session protocols.** A fresh session recovered the interrupted rename in this
  existing Windows checkout without previous conversation or assistant memory. Its
  full check matched the historical 97-test M1 baseline. Recovery from a fresh clone is untested (OQ-011).
- **Setup guides for macOS and Linux.** Never followed.

## Known limits of what is implemented

- The spawn guard recognises providers by program and package name. It is a safety net
  against accidents, not a security boundary.
- On Windows, if a process exits by itself at the moment of its timeout, the result can be
  reported as an unknown outcome. This is deliberate: it errs towards not retrying.
- A npm launcher is run with Genesis Evolution's own Node binary, not a `node.exe` next to the launcher.
- A descendant that moves itself to a new session (POSIX) or outlives its parent (Windows)
  cannot be detected.
- The environment stamp, its triggers and the loopback rule guard against accidents. A
  database superuser can remove triggers or rewrite the stamp; they are not a security boundary.
- `npm test` silently skips the 26 database tests when `GENESIS_EVOLUTION_TEST_DATABASE_URL` is
  unset. `npm run test:db` fails instead. Without CI (OQ-008) nothing forces either to run.
- IPv6 loopback (`[::1]`) is proven only at the parsing and driver-option level: the Compose
  port is published on 127.0.0.1, so no real connection over `::1` was made.
- An unstamped database that already has a `genesis_instance` table is treated as an
  interrupted initialization of our own and completed, not refused.
- The drop check and the drop are separate statements; a rename in between is not detected.
- Historical-column immutability covers `experiments` and `generations`, the only ledger
  tables that exist. Later tables need their own guards in their milestones.
- The live integration tests have not been independently rerun outside this machine.
- Preflight responses are not schema-validated (OQ-016); deferred to before M9 by the founder.

## Acceptance criteria from Requirement 0001

| Criterion | State |
| --- | --- |
| PostgreSQL persistence works | **Met on Windows x64**: migration and round-trip tests against PostgreSQL 18.7 (M2) |
| The worker executes a deterministic mock experiment end to end | Not started (M5, M8) |
| All state transitions are persisted | Not started (M5) |
| Worker termination and restart are tested | Not started (M8) |
| Duplicate job execution cannot corrupt the ledger | Not started (M3) |
| AWAITING_FEEDBACK consumes no provider resources | Not started (M5, M8) |
| Explicit feedback is persisted and used by the next generation | Not started (M6) |
| Candidate lineage survives restarts | Not started (M4, M8) |
| Provider failures and quota exhaustion are handled without uncontrolled retries | Partly: failure classes and their dispositions exist and are tested at the provider layer; the kernel that acts on them does not exist |
| No real provider usage occurs during automated tests | Holds today: the guard is tested and no real adapter exists. Must be re-proven when bridges are added (M9) |
| Actual test results are distinguished from unverified claims | Practised in this document |

## Review amendments from Requirement 0003

| Amendment | State |
| --- | --- |
| 1. Transactional concurrency limit | Not started (M3) |
| 2. Unknown outcomes never retried automatically | Classification implemented and tested at the provider layer. Blocking and reconciliation in the kernel not started (M3, M5) |
| 3. Restrictions fail closed | Implemented and tested with the mock. Real adapters not started (M9) |
| 4. Artifact integrity | Storage contract and verified read in the reference store. Atomic writes and recovery not started (M4) |
| 5. Plan preserved in the repository | Done: [plans/PHASE_0_1.md](plans/PHASE_0_1.md) |

## Planned

M3 to M10 and later items are in [ROADMAP.md](ROADMAP.md). None is started or authorized.

The plan's acceptance row "Development cannot touch the authoritative database" is covered
for M2 (role-mismatch and refusal tests); its M3 part, for the worker and CLI, is not started.
