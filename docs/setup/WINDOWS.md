# Setup on Windows

- Authority class: 5 (AI-written guidance)
- Status: Steps 1 to 4 and the database steps verified on Windows 11 x64 on 2026-12-06 (Docker Desktop 4.101.0, engine 29.10.1, WSL 2).
- Last updated: 2026-12-06

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Git for Windows | 2.40 or later | Verified with 2.51 |
| Node.js | 22.18.0 or later in the 22 line | Verified with 22.18.0; other release lines are rejected by `engine-strict` |
| npm | 10 or later | Comes with Node; verified with 10.9.3 |
| Docker Desktop | Needed from M2 for PostgreSQL | Uses WSL 2: virtualization on, and a restart after enabling the WSL features. Verified with 4.101.0. Agents install it only under an explicit founder exception (Requirement 0010) |

A version manager that reads `.nvmrc` or `.node-version` (nvm-windows, fnm, Volta) will
select the right Node automatically.

## Steps

1. Clone or copy the repository to a path without unusual characters.
2. Open a terminal in the repository folder. PowerShell, Command Prompt and Git Bash all work;
   the npm scripts do not depend on the shell.
3. Install dependencies exactly as locked:
   ```
   npm ci
   ```
4. Run every check:
   ```
   npm run check
   ```
   Compare the result with [STATUS.md](../STATUS.md).
5. Set up the database, below.

## Database (M2)

The same on every system; only installing Docker differs.

1. Start Docker Desktop and wait until the engine is running.
2. Copy `.env.example` to `.env`. Choose a password for `GENESIS_EVOLUTION_PG_PASSWORD` and
   use it in `DATABASE_URL` and `GENESIS_EVOLUTION_TEST_DATABASE_URL`.
3. Start PostgreSQL, published on `127.0.0.1` only:
   ```
   docker compose up -d --wait
   ```
4. Migrate and stamp the development database. The printed instance id can be pinned in
   `GENESIS_EVOLUTION_DB_INSTANCE_ID`:
   ```
   npm run db:init
   ```
5. Run the database integration tests. They create and drop their own
   `genesis_evolution_test_*` databases and never touch `genesis_evolution_dev`:
   ```
   npm run test:db
   ```
   `npm test` and `npm run check` skip these tests unless `GENESIS_EVOLUTION_TEST_DATABASE_URL`
   is set in the shell. `npm run test:db` loads `.env` and fails instead of skipping.

`docker compose down` stops the container and keeps the data; `docker compose down -v`
deletes the development database.

## Configuration

Copy `.env.example` to `.env`. Docker Compose, `npm run db:init` and `npm run test:db` read
it; nothing else does. Never commit `.env`.

## Things specific to Windows

- **Line endings.** The repository is LF everywhere (`.gitattributes`). Do not convert files to CRLF.
- **npm launchers.** Tools installed with npm appear as `.cmd` files, which cannot be started
  without a shell. Genesis Evolution reads the launcher and starts Node with the script it points at.
  A `.cmd` or `.bat` file that is not an npm launcher is refused.
- **Stopping processes.** Genesis Evolution stops a process tree with `taskkill /T /F` from the system
  directory. If the root process has already exited, its descendants cannot be found, and
  Genesis Evolution reports the outcome as unknown instead of guessing.
- **Durability.** Windows cannot flush a directory. This limit will be documented with the
  artifact store in M4.
- **Tests start real processes.** The suite starts short-lived Node processes and stops them.
  It never starts a real AI provider.
