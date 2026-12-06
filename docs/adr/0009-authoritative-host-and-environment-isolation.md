# ADR 0009 — One authoritative host, environment isolation, remote clients

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0004 (authoritative host, development database isolation, private GitHub synchronization); plan section "One authoritative host, many clients"

## Context

Several machines will hold the source code. Only one should hold the real experimental
record and the provider credentials. A development machine must never write to the
authoritative database by accident.

## Decision

- Exactly one authoritative Genesis execution host runs the worker and holds the
  authoritative database, artifact store and provider credentials.
- Source code is synchronized through Git. Experimental state never is.
- Other machines are development or review clients. A development machine runs its own
  database with the mock provider.
- **Environment isolation (M2, M3):** configuration declares a role: `development`, `test`
  or `authoritative`. Each database is stamped with its role and an instance id when
  created. The worker and CLI refuse to run when the configured role and the stamp
  disagree. Tests run only against databases they create. Destructive commands refuse the
  authoritative role. There is no default connection string.
- **Client boundary:** the CLI is a thin layer over kernel application services. A network
  transport for remote review can be added at that boundary later without changing the
  kernel. Feedback events record author and origin and are idempotent.
- The repository is prepared for private GitHub synchronization (clean ignore rules, no
  machine-specific paths, `main` branch). No remote is added, created or pushed without
  the founder's authorization.
- Never committed: credentials, `.env` files, runtime artifacts, database files, provider
  authentication state, agent working directories, logs.

## Not decided or built

- Which machine is the authoritative host (OQ-001). Until then every environment is
  `development` and no real experiment is run.
- Remote networking, distributed workers, cloud infrastructure and database
  synchronization are not built in M0/M1 and need a further decision.

## Consequences

- Role checks add a small amount of start-up friction in exchange for protecting the record.
- Until a remote is authorized, the repository exists on one machine (OQ-002).
