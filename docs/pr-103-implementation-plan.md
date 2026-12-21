# PR #103: Living Research and Implementation Plan

**Status:** research and planning in progress. Design choices marked pending
need the project lead's input before their dependent implementation begins.

This document builds on [the decomposition and decision record](pr-103-decomposition-plan.md),
including the developer's answers there. Update it as evidence and decisions
arrive; the sequence and implementation may change. The CI branch has been
created locally; other branch names remain proposals.

## Goals and decisions already made

- Restore reliable Kennel preview deployments after the platform change and
  identify the smallest project-specific changes needed.
- Keep the project-owned Forgejo unit and integration workflow as the CI gate
  for now (choice A). Investigate and repair its current failures.
- Railway is no longer used by this project. Verify the old workflow's actual
  use, then prepare its removal separately from the Kennel migration.
- Retain Better Auth and Keycloak during this work. Investigate auth separately
  after the platform work, without assuming replacement is needed.
- Record #103's other modernization and refactoring changes for later review;
  if needed, each receives its own human-guided PR.
- Obtain the project lead's decisions on design alternatives before implementing
  them. The recommendations below are proposals, not choices on the lead's behalf.

## Evidence collected so far

As checked on December 21, 2026, remote `main` is `2eef5b0` and #103's head is
`3af69ee`. Recheck both before creating a branch.

1. **Current CI:** `main` contains `.forgejo/workflows/test.yml`, which runs on
   PR open/reopen/synchronize, runs unit tests first, and runs PostgreSQL-backed
   integration tests after unit success. The [recent runs](https://git.cmu.dev/ScottyLabs/study/actions)
   confirm `test.yml` was invoked for ordinary PRs. Runs #223-225 failed and
   #226 was cancelled; run #200 succeeded on October 31. In [run #225](https://git.cmu.dev/ScottyLabs/study/actions/runs/225),
   unit passed and integration failed. Subsequent log inspection identified the
   immediate failure in #225 and #224: `devenv: command not found` during the
   integration job, before integration tests ran. Other failures have not all
   been examined. Required branch-protection settings have not been verified;
   the unauthenticated API returned HTTP 401.
1. **Old Railway workflow:** `.github/workflows/test-and-deploy.yml` is the only
   tracked file under `.github` on current `main`. It contains Railway deploy
   jobs and a push-triggered test flow. Forgejo has historical runs of a
   workflow with that filename, most recently observed [run #135](https://git.cmu.dev/ScottyLabs/study/actions/runs/135)
   on October 24. Thus `.github` was not merely inert in all historical
   branches. These runs and the lead's Railway confirmation support cleanup,
   but do not prove the status of a separate GitHub mirror, external consumers,
   branch protection, or all branch-specific workflows.
1. **Platform contract:** current Study declares
   `scottylabs.kennel.services.web.customDomain` in `devenv.nix` and exports a
   Nix package from its standalone `flake.nix`. The current
   [Kennel deployment guide](https://git.cmu.dev/ScottyLabs/kennel/src/branch/main/sites/docs/src/guides/deploying.md)
   instead documents a Kennel flake module and `services`, `sites`, and `tools`
   outputs; its service example sets `services.<name>.package` and
   `customDomain`. #103 imports that flake module and declares `services.web`.
   This is a credible mismatch to investigate, not proof of the exact preview
   failure or proof that every #103 change is required.
1. **Versions and scope:** current Study's `devenv.lock` pins Kennel
   `577e99c9ffb8a739bdad9188abe6d10084a884e6`; #103's `flake.lock` pins
   `d413a91dface3615853bef82a3bf63a82afb3b77`. Those are historical snapshots,
   while the guide above is on moving `main`; record the actual deployed platform
   revision before selecting an implementation. #103 reports a preview URL,
   but its discussion also reports broken sign-in. A deployment status alone
   therefore cannot establish functional parity.
1. **Tooling:** current Study uses Node 22, npm and `package-lock.json`.
   #103 uses Deno tasks and `deno.lock`, but still invokes Node for its Next
   server and integration tests. Current Kennel documentation also offers a
   Node option, whose module expects pnpm lockfiles. That establishes an
   alternative to Deno, not yet a supported drop-in path for Study's npm setup.

## Sequence and checkpoints

1. Gather baseline CI and preview evidence, inspect the Kennel contract, and
   record what has changed. These are research tasks and can begin now.
1. Fix the existing project-owned CI in a focused branch when the failing
   cause is established. Keep the lead informed if the fix needs a design choice.
1. Prepare a separate Railway workflow cleanup after checking its remaining
   consumers and branch-protection consequences.
1. Present a minimal Kennel compatibility design and its trade-offs for the
   lead's selection. Implement it on its own branch only after approval.
1. Revisit package-build separation and any remaining modernization only when
   platform evidence makes their need clear.

Each branch starts from the then-current approved base, not #103. Recheck status
and preserve existing work before switching branches; no branch, remote setting,
or deployment is changed by this plan.

## Workstream 1: diagnose and restore project-owned CI

**Status:** implementation in progress on `ci-baseline-and-ownership`; the lead
selected option B: retain the project-owned CI jobs and run the existing
disposable PostgreSQL test runner directly without `devenv` or OpenBao.

### Findings from the initial diagnosis

- The integration logs for [run #225](https://git.cmu.dev/ScottyLabs/study/actions/runs/225)
  and [run #224](https://git.cmu.dev/ScottyLabs/study/actions/runs/224) report
  `devenv: command not found` in the service-start step. Cleanup also cannot
  find it. Both unit jobs passed. This identifies a missing runner dependency,
  not an integration test assertion failure; other hidden problems may appear
  after it is resolved.
- Earlier [runs #201 and #202](https://git.cmu.dev/ScottyLabs/study/actions/runs/201)
  found `devenv` but updated Kennel and failed because its old
  `devenvModules` export was missing. Do not update the Kennel lock as part of
  this CI repair; deployment compatibility remains a separate workstream.
- On this Mac (Node 20.19.0, npm 10.8.2, PostgreSQL 15), using the existing
  installed dependencies, `npm run test:unit` passed 22 files / 109 tests, and
  `npm run test:integration` passed 4 files / 6 tests. The latter created a
  disposable PostgreSQL cluster and applied eight migrations. PostgreSQL could
  not allocate shared memory inside the sandbox, so that suite ran outside it.
  These are local results, not a clean `npm ci`, a `devenv`-shell run, or proof
  that the NixOS runner has the needed PostgreSQL binaries.
- The current integration entry point uses `DATABASE_URL_TEST` or starts its
  own temporary PostgreSQL instance. The workflow sets the older
  `CALENDAR_TEST_DATABASE_URL`, but the discovered `test/integration/` tests
  use `DATABASE_URL_TEST`; the old variable also remains in legacy files under
  `test/` that the documented integration command does not discover.
- CI integration tests use test defaults in `test/setup.ts` for auth and mock
  external auth/directory boundaries. This suggests OpenBao and `devenv` may
  not be needed for the current suite, but that must be verified in a clean
  runner environment before removing either dependency.
- The project job names are `Unit tests` and `Integration tests`. An anonymous
  branch-protection API request returned 401, so whether they are required is
  still unknown. Do not alter branch-protection settings without a separate
  decision.

### CI implementation decision

Both approaches preserve the project-owned workflow and both test jobs:

| Choice | Description | Trade-offs |
| --- | --- | --- |
| A. Provision a pinned `devenv` in CI. | Keep the existing OpenBao, `devenv up`, and shell-based workflow; explicitly provide a reviewed compatible `devenv` executable instead of assuming the runner has it. | Closest to today's setup, but retains external secrets and local-service setup even if tests don't need them; compatibility with the old Kennel module and runner must be checked. |
| B. Use the existing disposable PostgreSQL test runner directly (recommended for investigation). | Supply Node, PostgreSQL tools, and the existing pinned Prisma engines explicitly; install dependencies and invoke `npm run test:integration` without `devenv` or OpenBao, after proving test defaults suffice. | Fewer platform dependencies and closer to the documented test runner, but changes CI setup and needs an explicitly pinned PostgreSQL source, clean Linux verification, port/concurrency review, and confirmation that no tests require real secrets. |
| C. Restore `devenv` on the shared runner. | Ask the platform team to make the existing assumption true. | Minimal repository change, but depends on runner administration and its installed version; record ownership and pin/version guarantees. |

**Lead choice: B**, confirmed in chat. Preserve the existing job names,
PR triggers and unit-before-integration dependency. Make the workflow's Node,
PostgreSQL and Prisma inputs reproducible; run the existing integration command
with isolated test state; remove the now-unneeded OpenBao and `devenv` steps.
Keep the Kennel and application dependency locks unchanged. Check and resolve
the fixed PostgreSQL port collision for concurrent jobs.

**Implementation and verification sequence:**

1. Create a focused branch from the current `main`, preserving both untracked
   planning documents. Inspect the pinned nixpkgs version and existing test
   runner, then provide its Node/PostgreSQL tools to CI from that pinned input.

1. Adjust the disposable PostgreSQL runner so concurrent runs use isolated
   connections, retain the explicit `TEST_POSTGRES_PORT` option if practical,
   and test both the default and override paths without touching user data.

1. Change only the project-owned workflow steps needed for the chosen setup;
   retain Prisma engine paths, test ordering, meaningful job names and failure
   propagation. Confirm the environment cannot accidentally use a non-test DB.

1. Test from a clean checkout with clean dependencies where feasible; run both
   suites, targeted concurrency/failure checks, and workflow validation. Record
   platform-specific or runner-only checks that cannot be performed locally.

1. Verify both jobs on the final PR commit, including controlled failing unit
   and integration checks on an appropriate disposable PR, before declaring the
   workstream complete. Check required branch-protection statuses separately.

1. Inspect the job and step logs for #225 and at least one other recent failure.
   Compare the affected commits and identify whether failure occurs during
   Prisma engine build, dependency installation, OpenBao authentication,
   service startup, migration, database provisioning, or the tests themselves.
   If logs are inaccessible, record the restriction and obtain the failing step
   from someone with access; do not infer it from the job status.

1. Capture the baseline locally in the documented `devenv` environment:
   `npm ci`, `npm run test:unit`, and `npm run test:integration`. Use the
   runner's disposable database; never supply a shared or development database
   as `DATABASE_URL_TEST`. Record command, environment, and test counts.

1. Inspect `test/run-integration.sh`, `test/run-postgres-integration.sh`,
   `vitest.config.ts`, and `.forgejo/workflows/test.yml` together. In particular,
   check whether the workflow's `CALENDAR_TEST_DATABASE_URL` assignment is
   still meaningful after the test-runner reorganization; do not assume it is
   the failure without logs.

1. Verify exact CI job/status names and current branch-protection settings;
   report any gap to the lead before changing repository settings. Preserve
   unit-first, integration-second execution and useful logs.

1. Propose the smallest fix. Add a regression test or focused verification when
   it can test the actual failure; avoid tests that simply duplicate shell text.
   If the underlying issue is platform access or runner configuration, record
   the required platform-owner action instead of masking it in application code.

1. On a disposable PR or approved test branch, demonstrate a normal pass and
   verify that a deliberately failing unit test fails the unit job and prevents
   integration; separately verify a deliberately failing integration test fails
   its job. Remove the intentional failures before the final review. Confirm
   test counts and that CI does not silently skip either suite.

**Acceptance:** relevant local suites pass; both CI jobs pass on the final PR
commit; intentional failures are detected; job logs show both suites and their
results. Record any infrastructure blocker rather than claiming full coverage.

### Implementation progress and verification

- Created local branch `ci-baseline-and-ownership` and updated the project-owned
  workflow to use the locked nixpkgs Node and PostgreSQL tools, retain its
  existing Prisma engine package, and invoke the disposable integration runner
  without OpenBao or `devenv`. Job names, triggers, and ordering remain intact.
- The runner now starts PostgreSQL without a TCP listener in a unique Unix
  socket directory per run. `TEST_POSTGRES_PORT` remains available. Added an
  integration regression test checking the managed database's socket connection
  and empty TCP listen address; it skips when using an externally supplied DB.
- On macOS, two simultaneous pinned-tool integration runs passed using the same
  nominal port. A clean isolated `npm ci` followed by pinned Node unit tests
  passed 109 tests; the clean integration suite passed 6 tests with an explicit
  alternate port. After adding the isolation regression, the integration suite
  passed 7 tests. Temporary intentional unit and integration failures each
  produced exit status 1 and were removed from the isolated copy.
- Workflow YAML parsed, the shell passed `bash -n`, and `git diff --check`
  passed. A clean-copy `npx tsc --noEmit` reported an existing possible-undefined
  error in `src/app/(content)/feed/page.layout.test.tsx:58`. With test-only
  environment values, `npm run lint` reported existing errors in profile and
  server files. Neither check is currently part of this workflow and neither
  failure is attributed to this CI change.
- **Still pending:** a clean NixOS/Forgejo run with the actual Prisma engine
  derivation; PR-level passing and intentional-failure checks, including job
  dependency/skip behavior; and authenticated branch-protection inspection.
  No remote branch or PR has yet been created. Local macOS results cannot prove
  those runner-specific checks. A clean `npm ci` also reported 46 dependency
  audit findings (22 moderate, 19 high, 5 critical); investigate separately.

## Workstream 2: remove the obsolete Railway workflow

**Status:** Railway retirement confirmed by the lead; final consumer checks
remain. Proposed separate branch: `remove-railway-workflow`.

1. Recheck the full tracked `.github` inventory on the latest base and inspect
   the historical Forgejo run and workflow triggers. Determine whether any
   currently used branch still carries and runs this workflow.
1. Check whether the original GitHub repository/mirror is still active and
   whether its Actions, external integrations, or required status rules rely on
   the file. Check Forgejo required status settings as well. If access is
   unavailable, record exactly what remains unknown and ask the lead/owner.
1. Once the consumer check is resolved, remove only
   `.github/workflows/test-and-deploy.yml` and any now-empty tracked structure;
   do not remove `.forgejo`. Update documentation only where it still instructs
   use of Railway. Do not delete remote Railway resources or secrets as part of
   this PR.
1. Inspect the diff and confirm `.forgejo/workflows/test.yml` remains unchanged.
   Verify its PR jobs appear and run on the cleanup PR. A passing preview is
   useful evidence of the Kennel path, but may currently be blocked by the
   separately investigated platform failure.

**Acceptance:** consumer checks and any remaining limitations are documented;
the obsolete file is gone; current PR tests still run; no deployment resources
or unrelated configuration are removed. If a live consumer exists, stop and
agree on its migration before deletion.

## Workstream 3: find the Kennel compatibility change

**Status:** research can begin; the implementation design is pending evidence
and lead approval. Preview breakage is a reported problem to reproduce and
diagnose, not a reason to assume the flake module is the sole cause.

1. Pick a representative failing PR from the current codebase. Record its head
   SHA, timestamps, Kennel/nixbot statuses, preview URL, HTTP/health response,
   and accessible build/deployment logs. Do not record secret values, OAuth
   codes, or tokens. Distinguish evaluation, build, deployment, health, routing,
   application startup, and sign-in failures.
1. Compare that evidence with #103's latest preview and statuses, including the
   reported sign-in failure. A healthy service check is not an authenticated
   end-to-end test. Note that old previews or status results may be stale.
1. Identify the version currently deployed by DevOps and read the matching
   Kennel documentation, release history, and relevant module/server source.
   Compare it with Study's locked `devenv` input and #103's flake lock. Determine
   precisely which output names, resource declarations, service executable,
   database provisioning, secrets/environment, health endpoint, and preview
   routing the deployed platform expects.
1. In an isolated local experiment, evaluate current `main` and a minimal
   candidate configuration. Check whether `services.<system>.web.package` and
   the deployment manifest are produced as required, whether the existing npm
   `buildNpmPackage` can be used as the service package, and which Kennel
   modules/conventions are mandatory versus optional. Do not deploy or update
   project configuration as part of this experiment.
1. Prepare an evidence table: observed failure; old and new contracts; smallest
   candidate fix; behavior preserved; local/preview test; unresolved questions.
   Ask the platform owner for clarification if the deployed revision, deadline,
   migration path, or npm support cannot be determined from available evidence.
1. Present the design choices below to the lead. After selection, turn the
   chosen alternative into file-by-file changes and a focused PR plan. Decide
   whether packaging must be a separate PR only after this sketch exists.

### Development environment: what changes for a contributor?

**Current `main`:** `devenv shell` provides Node/npm, secrets and migration
scripts; `devenv up` starts PostgreSQL and Ricochet. `devenv.nix` also declares
the old Kennel service configuration. A separate `shell.nix` exists for a
Prisma/PostgreSQL Nix shell.

**#103:** removes `devenv.nix`, `devenv.yaml`, `devenv.lock`, and `shell.nix`;
the Kennel flake module provides `nix develop`, and Pitchfork starts local
services. Its app process and scripts use Deno. Its README describes the new
commands. Kennel's [local-development guide](https://git.cmu.dev/ScottyLabs/kennel/src/branch/main/sites/docs/src/guides/local-development.md)
states projects not yet migrated still use `devenv shell`.

| Choice | Benefits | Costs and questions |
| --- | --- | --- |
| A. Retain `devenv` for local development while adapting deployment outputs. | Familiar commands and less contributor disruption; isolates deployment work. | May duplicate platform configuration or require maintaining two inputs. Must establish whether the current Kennel revision still exports the old `devenv` module and whether parallel configurations can coexist. |
| B. Adopt Kennel's `nix develop`/Pitchfork environment. | Aligns with the current documented platform and may reduce project-owned infrastructure. | Changes onboarding, service lifecycle, secrets handling, shell hooks, and CI integration. Those need parity tests and team retraining. Deno is a separate choice. |
| C. Keep both temporarily, then choose. | Allows side-by-side migration and contributor feedback. | More configuration and testing, with a risk the two environments drift. Define an owner and end date if selected. |

**Lead choice:** pending. First establish which choices are technically supported.

### Supported operating systems

**Current `main`:** the deployment flake explicitly defines packages for
`x86_64-linux` and `aarch64-linux`. That does not by itself prove whether the
separate `devenv` development shell works on a Mac. **#103:** adds
`aarch64-darwin` to its flake systems and a macOS ARM Prisma engine, while its
service package metadata remains Linux-oriented. It does not add Intel macOS.

Supporting a system means maintaining the relevant shell, package/engine,
dependency and tests for it; it is not just adding a platform string. Linux
build targets and contributors' development machines are separate decisions.

**Lead choices pending:** which deployment architectures actually run in Kennel,
and which developer environments must work (Linux x86/ARM, Apple Silicon macOS,
Intel macOS, or other)? Inventory the team and verify each selected environment
on a real host or a documented equivalent; do not assume a cross-build proves
an interactive shell works.

### Pinning platform dependencies

**Current `main`:** `devenv.yaml` points at Kennel without naming a revision,
but `devenv.lock` records a specific commit. The standalone `flake.lock` pins
its Nix inputs separately. **#103:** points the flake input at Kennel without
an inline revision, but its `flake.lock` records a specific commit; its
reusable CI workflow separately references Kennel `@main` and can move without
a change to Study's lockfile.

| Choice | Benefits | Costs |
| --- | --- | --- |
| A. Use a reviewed lockfile revision and update it through PRs. | Repeatable evaluations and reviewable platform changes, while retaining normal Nix update tooling. | Requires deliberate updates and testing; an old pin can miss fixes. |
| B. Use an explicit immutable revision in the input URL as well. | Makes the intended revision visible in the source. | Adds another place to update and can complicate automated lock updates; the lockfile already pins resolution. |
| C. Resolve a moving branch outside the lockfile. | Updates arrive automatically. | Results can change without a Study change; hard to reproduce and review. |

**Lead choice:** pending. Separately, any future shared CI reference must have
its own version policy; a Nix lockfile does not pin a Forgejo workflow.

### Prisma engines and build packaging

**Current `main`:** builds a custom package fetching Prisma engine binaries at
commit `34ace0e...`, matching the lockfile's engine; Nix patches Linux binaries
and sets engine paths for build and startup. The flake notes that the nixpkgs
engine version is incompatible. The runtime wrapper applies Prisma migrations
before starting Next. **#103:** retains that same engine commit and the custom
derivation, adds an Apple Silicon engine, changes the app build from
`buildNpmPackage` to Kennel's Deno helper, and adjusts packaging for Deno's
`node_modules` layout. Thus #103 itself does not eliminate the workaround.

| Choice | Benefits | Costs |
| --- | --- | --- |
| A. Preserve the existing engine package and npm build initially. | Smaller migration; retains the known client/engine match and startup contract. | Continued maintenance of hashes and engine version; verify it works with the chosen Kennel/nixpkgs revision. |
| B. Replace the engine/package approach only after a separate compatibility investigation. | May reduce maintenance if a supported matching engine is available. | Requires verifying all target platforms, client generation, migrations, and runtime; may need a Prisma upgrade and its own PR. |

**Lead choice:** pending after the compatibility investigation. Check the
actual resolved Prisma versions in `package-lock.json`, rather than relying on
the semver range in `package.json`.

## Workstream 4: Kennel implementation and verification

**Status: waiting on workstream 3's evidence and the lead's choices.** There is
not yet an approved file-by-file implementation plan. Proposed branch:
`kennel-compatibility`; split package changes into a separate branch only if the
approved sketch makes that useful and independently testable.

The future plan must specify the input revision; exact flake/service outputs;
local service and secrets configuration; npm/build and Prisma handling; files to
change; migration ordering; and how CI keeps working. It must preserve current
auth and Calendar contracts. It must also define a rollback to a previously
working deployment/configuration, accounting for database migration behavior.

Before review, run the agreed clean build and platform checks, full unit and
disposable-database integration suites, typecheck and lint; then exercise a PR
preview for health, app load, login and authenticated access. Confirm a Calendar
connection and representative group action if the change could affect their
environment or routing. Record actual commands, results and any unavailable
checks. The lead decides the final acceptance and rollback criteria once the
failure and proposed fix are understood.

## Workstream 5: shared Kennel CI

**Status: not required by the lead's current choice.** Keeping the project-owned
Forgejo tests as the gate means there is no reason to replace them with the
shared workflow now. Kennel/nixbot build and deployment statuses may still be
reported independently; investigate their role in actual branch protection.
Only revisit a shared workflow if a documented platform requirement or later
team decision calls for it. No transition implementation plan is needed now.

## Workstream 6: package manager and Deno

**Status: decision pending platform research; no migration implementation plan
yet.** Deno is a JavaScript/TypeScript runtime with a built-in task runner,
dependency management, and development tools. Node is another JavaScript runtime;
npm manages this project's Node dependencies and scripts. They can coexist:
using a Deno task to launch a Node program does not mean the program runs on
Deno. #103 demonstrates that distinction by using Node for parts of this app.

Deno can provide integrated tooling and consistency with a platform's Deno
helpers. Adopting it also changes lockfiles, installation, scripts, developer
habits, and sometimes Node-package/native-addon compatibility. A mixed setup adds
another runtime to learn and debug. Neither a flake module nor the word
"Kennel" alone proves Deno is necessary: current Kennel documents both Deno and
Node paths, but its provided Node path uses pnpm, and whether an existing npm
derivation is accepted needs the experiment in workstream 3.

**Lead choice after research:** (A) keep npm; (B) use Deno for a narrowly
identified platform task while keeping npm for the app; or (C) migrate the
application toolchain to Deno in a separately reviewed PR. Record a concrete
benefit or platform requirement and full command/test parity for any change.

## Workstream 7: product and dependency modernization

**Status: deferred until the rest of this work is complete.** No implementation
plan yet. Record potential Next/React, Tailwind, Zod/other dependency, lint and
formatting, UI/hook, and Calendar changes from #103 for later assessment. For
each, first identify a real need and obtain human design input. If approved,
create a focused PR with its own tests and review rather than importing the
whole #103 diff.

## Workstream 8: authentication follow-up

**Status: deferred until the platform work is complete.** Current Better Auth,
Keycloak, session tables, and behavior remain in place. No replacement or
database migration implementation plan exists. Afterwards, investigate whether
any concrete auth issue warrants its own proposal; if so, involve the lead in
the design, migration, rollout, and testing decisions.

## Decision and evidence log

| Topic | Status | Next input |
| --- | --- | --- |
| CI authority | Selected: retain project-owned Forgejo tests. | Diagnose failing integration and verify required statuses. |
| Railway workflow | Railway retired; consumer verification pending. | Check GitHub/mirror and branch settings, then cleanup PR. |
| Kennel compatibility | Reported broken previews; exact contract failure unconfirmed. | Reproduce, inspect platform version and compare minimal candidate. |
| Development environment and systems | Pending. | Lead chooses after supported options and team needs are established. |
| Platform pin and Prisma/package approach | Pending. | Present evidence and alternatives to lead. |
| Shared Kennel CI | Not currently needed. | Reopen only for a specific requirement or team decision. |
| npm versus Deno | Pending. | Verify platform compatibility; lead chooses. |
| Auth | Preserve now; investigate later. | Revisit after platform work. |
| Other modernization | Deferred. | Assess separately after this work. |
