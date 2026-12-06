# Requirement 0006 — Private GitHub repository

- Authority class: 1 (Founder-approved requirement)
- Status: In force
- Date received: 2026-12-06
- Origin: Founder's message after the M0/M1 results were reported, and the founder's answers to a three-question form
- Recorded by: AI agent. The founder's message and response are verbatim; the option wording was written by the agent and selected by the founder.

## The founder's message, verbatim

````text
initialize this project as a new private repository to my github account. once initial commit is pushed we will move onto the next step
````

## The founder's response to the follow-up form, verbatim

````text
repoName=genesis-evolution, createMethod=user_creates, existingRepo=unrelated_leave
````

## What each selection said

| Question | Option selected | Text of the selected option |
| --- | --- | --- |
| Repository name | `genesis-evolution` | Name for the new private repository under FinalHoney |
| How the repository gets created | `user_creates` | I'll create it empty at github.com/new (no README, licence or .gitignore), then you push |
| The existing FinalHoney/genesis repository | `unrelated_leave` | A different or older project: leave it alone |

## Context given to the founder with the form

````text
1. Name clash: your account already has a private repository FinalHoney/genesis (created 2025-08-31, TypeScript, default branch master, last updated 2025-11-04). GitHub names ignore case, so "Genesis" is taken. I have not touched it and will not push into it unless you tell me to.

2. Creating the repository: nothing on this machine lets me create a GitHub repository directly. The GitHub CLI is not installed and my GitHub tools are read-only. Pushing itself is fine: Git Credential Manager is configured, and may open a browser sign-in for you.

What I will push: the existing history on main (692e246 and 21dc37a), plus one small commit recording this authorization and closing the open question about the remote. I will not squash, because the handoff cites 692e246.
````

## What this authorizes, read narrowly

- One private repository, `FinalHoney/genesis-evolution`, created by the founder.
- Adding it as the remote `origin` and pushing the existing history of `main` to it,
  together with the commits that record this push.

## What it does not say

- It does not authorize M2 or any other milestone. "The next step" is for the founder to name.
- It does not authorize a public repository, another remote, a CI workflow, or any change
  to the existing `FinalHoney/genesis` repository.
- It does not say whether later pushes may be made without asking (OQ-014).
