# Open questions

- Authority class: 5 (Working register; informative)
- Status: Current
- Last updated: 2026-12-06

Unresolved decisions and contradictions. Only the founder closes a question that concerns
requirements, authorization or cost. When a question is closed, keep the entry, mark it
Closed, and say where the answer is recorded.

| Id | Question | Blocks | Needs | Status |
| --- | --- | --- | --- | --- |
| OQ-001 | Which machine is the authoritative Genesis Evolution execution host? | Any real experiment; the `authoritative` role | Founder decision | Open |
| OQ-002 | The repository exists on one machine only, because no Git remote is authorized. May a private remote be created, or will the repository be copied another way? | Independence from a single machine; running the suite on the MacBook | Founder decision | Closed 2026-12-06: private remote `FinalHoney/genesis-evolution` authorized in [Requirement 0006](requirements/0006-private-github-remote.md) |
| OQ-003 | [VISION.md](VISION.md) is an AI draft assembled from the founder's statements. Is it approved, or what should change? | VISION.md leaving Draft | Founder review | Open |
| OQ-004 | ADRs 0001–0011 record decisions the founder approved through the plan, but their wording has not been reviewed one by one. | Nothing; affects how much weight the wording carries | Founder review | Open |
| OQ-005 | Docker Desktop is not installed. The founder chose to install it. | M2 and everything after it | Founder action | Closed 2026-12-06: installed in-session under [Requirement 0010](requirements/0010-m2-install-exception.md) (Docker Desktop 4.101.0, WSL 3.0.5, after a restart) |
| OQ-006 | Is the `copilot` program on this machine (a VS Code shim) the standalone Copilot CLI, or must the Copilot bridge use the SDK? | Design of the Copilot bridge (M9) | Investigation in M9 | Open |
| OQ-007 | Do Codex, Antigravity and Copilot each offer documented per-invocation controls that enforce the structured-output-only profile? A provider that does not is unavailable to Genesis Evolution. | M9; which bridges can exist at all | Investigation in M9 against current official documentation | Open |
| OQ-008 | Should a CI workflow be added? It can consume paid minutes on a private repository, especially on macOS runners. | Automated macOS and Linux testing | Founder decision | Open |
| OQ-009 | macOS and Linux are untested. The `posix` platform code and both setup guides are written but have never been run. | Any claim of macOS or Linux support | Running `npm run check` on those systems | Open. Partial: an external Linux source-level review passed 14 targeted provider invocation tests and `docs:check`; the full Linux Vitest suite did not initialize (Windows-native dependencies in the archive, Node below the pinned minimum). See [Requirement 0009](requirements/0009-m2-authorization.md). No full Linux compatibility is claimed |
| OQ-010 | How will the worker run TypeScript outside tests: a build step, or Node's built-in type stripping? Packages currently export source and there is no build. | Starting `apps/worker` (M5) | Technical decision and an ADR | Open |
| OQ-011 | Can a fresh session recover from a fresh clone? Recovery in an existing renamed Windows checkout succeeded without prior conversation; see the [handoff](handoffs/2026-12-06-02.md). | Confidence in ADR 0010 | The fresh-clone setup in [ROADMAP.md](ROADMAP.md) | Open: partial evidence |
| OQ-012 | Node is pinned to the 22 release line (`>=22.18.0 <23`) because only 22.18.0 was tested, and `engine-strict` rejects anything else. Requirement 0001 says "Node.js 22+ supported LTS". Should the range be widened once a newer LTS has been tested? | Using a newer Node on another machine | Founder preference, then testing | Open |
| OQ-013 | The five domain contracts were defined before any real domain exists and are exercised only by a small test domain. They may need to change. | Nothing now | Confirmation or revision in M7 | Open |
| OQ-014 | Requirement 0006 authorizes the initial push to `origin`. May agents push later commits on `main` without asking each time, for example at the end of a session after `npm run check` passes? Until answered, agents ask before each further push. | Keeping the remote current without a prompt | Founder decision | Open |
| OQ-015 | How should the filesystem artifact store reject file/directory prefix collisions, Unicode normalization collisions across filesystems, and additional Windows reserved device-name variants? | M4 filesystem store and portability tests | Design and test each case in M4 | Deferred under [Requirement 0008](requirements/0008-m1-audit-corrections.md); no M1 artifact-path changes |
| OQ-016 | Preflight availability, authentication and restriction verification responses require runtime schema validation. Malformed truthy strings such as authenticated: "false" or enforced: "false" currently permit mock dispatch. | Enabling real providers in M9. Does not block M2 | Fix and regression tests before M9 | Deferred under [Requirement 0009](requirements/0009-m2-authorization.md); not changed in M2 |
| OQ-017 | `npm audit` reports 4 moderate advisories (GHSA-67mh-4wv8-2f99) in an old esbuild pulled in by `drizzle-kit` 0.31.11 through `@esbuild-kit`. It affects esbuild's development server, which Genesis does not run; `drizzle-kit` is a dev tool used only to generate migrations. The only offered fix is a breaking downgrade. Accept, or wait for drizzle-kit 1.0? | Nothing now | Founder decision | Deferred: the founder allowed it to remain documented for later reassessment, with no breaking dependency change just to clear `npm audit` ([Requirement 0011](requirements/0011-m2-audit-corrections.md)) |
| OQ-018 | [ADR 0012](adr/0012-database-access-and-environment-stamp.md) (database access, environment stamp, loopback rule, test databases) is AI-written and Proposed. Accept, or what should change? | ADR 0012 leaving Proposed | Founder review | Accepted in principle subject to corrections ([Requirement 0011](requirements/0011-m2-audit-corrections.md)). Corrections made in `50633b1` and recorded in the ADR; awaiting the founder's review of them |
| OQ-019 | The M2 audit (Requirement 0011) found: IPv6 loopback URLs misparsed by the driver; percent-encoded database names read differently by policy and driver; malformed encoding throwing `URIError`; unrestricted `search_path`; foreign objects outside `public` not detected; unserialized initialization; cleanup without an identity check; mutable historical columns. | M2 acceptance | Founder review of `50633b1` | Corrected and regression-tested in `50633b1`; live tests ran on this Windows machine only. Remaining limits are listed in [STATUS.md](STATUS.md) |

## Recovery observations (2026-12-06)

- At `99330ae` only the root and kernel manifests had unstaged rename edits;
  imports, the other workspaces and the lockfile still used the old scope.
  The clean M1 results at `692e246` did not verify this mixed tree.
- Requirement 0006 authorizes a private remote. The roadmap called it done, but
  `git remote` listed none in this checkout. Remote existence and push history
  were not checked; this recovery authorizes neither configuring nor pushing one.
