# Requirement 0007 — Rename recovery and continuity validation

- Authority class: 1 (Founder directive, verbatim)
- Status: Session-specific authorization at the M1 gate
- Date received: 2026-12-06
- Origin: Founder's fresh-session recovery request

````text
# Genesis Evolution — Fresh-session recovery and continuity validation
This is a new development session with no reliance on previous conversations or assistant memory.

The project directory has been renamed from `Genesis` to `genesis-evolution`. The previous Copilot session can no longer load because its working directory references the old folder name.

The previous agent began renaming internal project references but explicitly reported that the rename was partially complete and untested.

## Step 1 — Reconstruct project context
Follow the repository's initialization protocol using START_HERE.md, AGENTS.md, CONTEXT_INDEX.md, the latest handoff and docs/STATUS.md.

Before modifying any files, report:

- The project's purpose and architectural direction.
- Current implementation milestone.
- Last verified test results.
- Outstanding questions and constraints.
- Current authorization boundary.
- Any discrepancies between the documentation and actual repository state.

## Step 2 — Recover the interrupted rename
Authorization is granted to complete the project rename to `genesis-evolution`.

Inspect the current Git status, commit history, staged changes and working-tree differences.

Preserve existing work and Git history.

Check package names, workspace dependencies, imports, configuration variables, test fixtures, documentation links and lockfile consistency for incomplete or contradictory rename changes.

Distinguish active identifiers that require renaming from historical records that should remain unchanged.

Do not rewrite historical founder requirements, accepted ADRs or previous handoffs merely to replace the old project name.

Do not access or modify Copilot's internal session files.

## Step 3 — Verify the implementation
Complete the rename consistently throughout active project files.

Reconcile package-lock.json with any intentional package-name changes before performing a clean dependency installation.

Run the full type-check, test suite and documentation consistency check.

Report actual results and any discrepancies from the previously verified M1 baseline.

## Step 4 — Preserve continuity
Record the project rename, interrupted-session recovery, verification results and any relevant decisions in the repository.

Update the appropriate current-state documentation and create a new session handoff.

Commit the verified rename locally.

Stop at the existing M1 review gate.

Do not proceed to M2, invoke live AI providers, create or push a remote repository, enable billing or install system software.

The objective is to demonstrate that Genesis development can recover from the complete loss of its previous AI conversation using repository knowledge and actual implementation evidence alone.
````
