# Requirement 0004 — Cross-platform development

- Authority class: 1 (Founder-approved requirement)
- Status: In force
- Date received: 2026-12-06
- Origin: Founder's response to the second version of the Phase 0/1 plan
- Recorded by: AI agent, verbatim. Do not edit the quoted text.

````text
## Additional architectural requirement — Cross-platform development

Genesis must support development across my Windows desktop and macOS MacBook, with eventual production deployment on Linux.

Preserve the existing approved architecture, milestones and M0/M1 implementation gate.

Incorporate the following requirements:

- All shared application code must be platform-agnostic wherever possible.
- Support Windows x64, macOS ARM64/x64 and Linux as target environments.
- Isolate platform-specific executable discovery, subprocess spawning, process-tree termination and filesystem durability behaviour behind internal adapters.
- Avoid hardcoded Windows paths, PowerShell-only package scripts and operating-system-specific assumptions in the kernel.
- Use Node.js path utilities, portable npm scripts and environment-based configuration.
- Pin supported Node.js versions and commit dependency lockfiles.
- Ensure Docker Compose supports both x64 and ARM64 development environments.
- Document local development setup separately for Windows, macOS and Linux.
- Prepare the repository for private GitHub synchronization, but do not create or publish a remote repository without my authorization.
- Exclude credentials, environment secrets, runtime artifacts, database files and provider authentication state from Git.
- Development databases must remain isolated from the authoritative Genesis experimental database.
- The architecture must support one authoritative Genesis execution host with multiple remote development and review clients.
- Design the subprocess runner and provider adapters for cross-platform testability. Do not claim compatibility with operating systems that have not been tested.

Do not implement remote networking, distributed workers, cloud infrastructure or database synchronization during M0/M1.

Record these requirements in the architectural documentation and an appropriate ADR. Continue the currently authorized M0/M1 implementation without expanding its scope unnecessarily.
````
