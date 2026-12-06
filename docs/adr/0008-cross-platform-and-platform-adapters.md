# ADR 0008 — Cross-platform support through platform adapters

- Authority class: 2 (Accepted architectural decision)
- Status: Accepted
- Date: 2026-12-06
- Basis: Requirement 0004; plan section "Cross-platform and deployment topology"

## Context

Genesis is developed on a Windows x64 desktop and a MacBook (ARM64 or x64) and will be
deployed on Linux. Starting programs, stopping process trees, finding executables and
making files durable all differ between these systems.

## Decision

- Targets: Windows x64, macOS ARM64 and x64, Linux.
- Shared code is platform-agnostic. The kernel, provider contract, mock, adapter parsing
  logic and domain plugins contain no operating-system branches.
- Everything operating-system-specific is in `packages/platform`, behind one `Platform`
  interface with `win32` and `posix` implementations:
  - executable discovery (PATH; on Windows also PATHEXT and npm `.cmd` launchers, which are
    replaced by Node plus the script they point at, never run through a shell);
  - spawning with argument arrays and no shell;
  - process-tree termination that reports whether it was confirmed (`taskkill /T /F` on
    Windows; process-group signals on POSIX);
  - filesystem durability (interface in M1, implementation in M4).
- `createPlatform` is the only place the operating system is inspected. An unsupported
  system is refused.
- The current directory is never searched for executables.
- No hardcoded paths or drive letters. Paths use `node:path`; locations come from
  environment variables validated with Zod.
- npm scripts call Node-based tools only. No PowerShell or Bash-only syntax.
- Node is pinned (`engines`, `.nvmrc`, `.node-version`, `engine-strict`) to the tested
  release line, and `package-lock.json` is committed.
- Line endings are LF everywhere (`.gitattributes`, `.editorconfig`).
- Docker Compose (M2) uses the official multi-architecture PostgreSQL image, no platform pin.
- Setup is documented separately for [Windows](../setup/WINDOWS.md),
  [macOS](../setup/MACOS.md) and [Linux](../setup/LINUX.md).

## Testing and claims

- Platform logic takes its filesystem, environment and signalling functions as inputs, so
  the logic of both implementations is tested on every operating system.
- Tests that start real processes exercise only the implementation of the system they run on.
- The fake provider CLI is a Node script started with the running Node binary.
- A system is marked tested in [STATUS.md](../STATUS.md) only after the suite has run on it.

## Consequences

- One extra package, justified because both the kernel and providers must stay free of
  operating-system code.
- Until the suite runs on macOS and Linux, the `posix` implementation is written but untested.
