# Setup on macOS

- Authority class: 5 (AI-written guidance)
- Status: UNTESTED. Written without access to a Mac. Nothing here has been run on macOS.
- Last updated: 2026-12-06

Applies to Apple silicon (ARM64) and Intel (x64). The first person to follow this guide
should record what happened in [STATUS.md](../STATUS.md) and fix this file.

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Git | 2.40 or later | Xcode Command Line Tools or Homebrew |
| Node.js | 22.18.0 or later in the 22 line | Other release lines are rejected by `engine-strict` |
| npm | 10 or later | Comes with Node |
| Docker Desktop | Needed from M2 for PostgreSQL | The founder installs it; agents do not. Database steps: [WINDOWS.md](WINDOWS.md#database-m2); untested on macOS |

A version manager that reads `.nvmrc` or `.node-version` (nvm, fnm, Volta) will select the
right Node. With nvm: `nvm install` in the repository folder.

## Steps

1. Clone the private repository (you need access to the founder's GitHub account):
   ```
   git clone https://github.com/FinalHoney/genesis-evolution.git
   ```
2. In a terminal in the repository folder:
   ```
   npm ci
   npm run check
   ```
3. Record the result in [STATUS.md](../STATUS.md): macOS version, architecture, Node
   version, and the counts of passed, failed and skipped tests.

## What to expect, and what has not been proven

- **This will be the first run of the `posix` platform code against real processes.** The
  logic was tested on Windows with stand-ins for the filesystem and for signals. Spawning,
  process groups and tree termination have never run on macOS.
- **`npm ci` on macOS is unproven.** The lockfile was generated on Windows. It lists the
  macOS builds of the native packages (`darwin/arm64` and `darwin/x64`), which is a good
  sign but not a test. If `npm ci` fails, do not edit the lockfile by hand; record the
  failure in [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).
- **File flush.** Node's file flush on macOS does not force the drive to write through.
  This matters for the artifact store in M4 and will be documented there.
- **Case sensitivity.** The default macOS filesystem ignores case. Genesis Evolution rejects artifact
  paths that differ only by case, on every system.

## Configuration

Copy `.env.example` to `.env` for reference. Nothing loads `.env` automatically in M0/M1.
Never commit `.env`.
