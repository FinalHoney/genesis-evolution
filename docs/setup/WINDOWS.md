# Setup on Windows

- Authority class: 5 (AI-written guidance)
- Status: Steps 1 to 4 verified on Windows 11 x64 on 2026-12-06. Step 5 not yet applicable.
- Last updated: 2026-12-06

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Git for Windows | 2.40 or later | Verified with 2.51 |
| Node.js | 22.18.0 or later in the 22 line | Verified with 22.18.0; other release lines are rejected by `engine-strict` |
| npm | 10 or later | Comes with Node; verified with 10.9.3 |
| Docker Desktop | Not needed until M2 | The founder installs it; agents do not |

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
5. From M2: start Docker Desktop, then follow the database instructions that M2 will add here.

## Configuration

Copy `.env.example` to `.env` for reference. Nothing loads `.env` automatically in M0/M1;
set variables in your shell if you need them. Never commit `.env`.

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
