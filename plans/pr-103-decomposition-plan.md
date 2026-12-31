# PR #103 Decomposition and Decision Plan

**Status:** proposed; no implementation is authorized by this document.

## Recommendation

Do not merge PR #103 or try to repair it in place. Its stated goal (adopting
an upcoming Kennel platform interface) is entangled with unrelated product,
runtime, dependency, tooling, authentication, database, Calendar, styling, and
formatting changes. Instead, keep `main` as the known-good baseline and create
small branches only after the responsible project lead has selected the design
for that concern.

This approach is consistent with the repository's own feature workflow:
understand the need, record decisions, make independently verifiable commits,
then validate locally and on the Kennel preview. PR #103 may be used as a
reference for platform APIs, but is not an approved design or implementation
source.

## What was investigated

This plan was prepared from the current `main` commit (`2eef5b0`), the complete
PR #103 head (`3af69ee`), repository documentation, test configuration,
deployment configuration, database schema and migrations, and relevant git
history.

Useful project history includes:

- `60e7d01` deliberately introduced Kennel deployment, `devenv`, the flake,
  health endpoint, and deployment environment mapping.
- `be6a760` deliberately moved Google Calendar to a server-side OAuth
  authorization-code flow through Ricochet. `docs/google_calendar.md` records
  the security and preview-deployment properties that must remain true.
- `4262572` deliberately split tests into automatically discovered unit and
  PostgreSQL integration suites, added safe temporary-database handling, and
  made Forgejo CI run them in sequence.

The present Forgejo workflow runs `npm run test:unit` and then
`npm run test:integration`. Kennel independently builds and deploys an open PR
preview. The application currently uses npm, Next 14, React 18, Prisma 5, and
Better Auth with Keycloak. The current Nix package contains a purposeful Prisma
engine compatibility workaround; it should not be discarded without proving an
equivalent build.

## Why PR #103 must be split

PR #103 changes 153 files (about 7,067 additions and 17,409 deletions). In one
change it:

- replaces the owned Forgejo test workflow with a reusable workflow referenced
  at the mutable `ScottyLabs/kennel` `main` branch;
- deletes the legacy GitHub/Railway workflow without first establishing whether
  it is still operational or intentionally retained;
- replaces the existing flake and `devenv` configuration with Kennel module
  configuration;
- changes from npm to Deno and replaces the dependency lockfile;
- upgrades Next 14 to 16, React 18 to 19, Tailwind 3 to 4, Zod 3 to 4, and
  several other dependencies;
- replaces Better Auth and the Keycloak integration with a custom OIDC/session
  implementation;
- applies a migration that deletes every active session and drops the Better
  Auth `Account` and `Verification` tables;
- refactors Calendar code and tests; and
- reformats and restructures a substantial portion of the UI and feature code.

Those are independent designs with different owners, risks, rollback paths,
and verification needs. Combining them obscures both intent and regressions.
The existing PR check failure is also not diagnosable as a single product issue:
the new hook check provisions PostgreSQL, runs Prisma generation and migrations,
then invokes the changed test command through the new toolchain. The protected
CI log does not reveal which inner command failed. A focused change is required
before such a failure can be meaningful.

## Guardrails for every follow-up PR

1. One decision and one observable purpose per PR. Do not bundle framework,
   auth, Calendar, database, UI, or formatting work into platform work.
1. Preserve the current unit and integration suites until a replacement has
   demonstrated equivalent or stronger coverage. A green deployment is not a
   substitute for test execution.
1. Pin external build/CI behavior to reviewed immutable revisions where
   possible. A reusable workflow at another repository's moving `main` branch
   makes this repository's required checks change without a review here.
1. Write or update tests before changing behavior. Run unit tests, integration
   tests against the disposable database, type checking, linting, relevant Nix
   checks, and a PR-preview smoke test.
1. Treat existing OAuth and Calendar documentation as acceptance criteria. In
   particular, preserve callback-relay support for arbitrary previews, PKCE and
   session-bound single-use state, server-only token storage, and user/app
   isolation.
1. Do not run a destructive schema migration without an approved data migration,
   rollback plan, and an explicit user-session impact decision.
1. Each implementation PR needs an issue or decision record explaining why it
   exists. "Compatibility" alone is insufficient until the exact required
   Kennel version/interface and deadline are confirmed.

## Proposed sequence of focused work

The items below are intentionally conditional. A numbered item is not approval
to start it; it is the smallest branch to create *if* its preceding decision is
approved.

### 0. `docs/pr-103-decomposition-plan` - this decision record

**Includes:** this document and any lead-approved decision updates only.

**Excludes:** configuration or application changes.

**Verification:** review this document against #103, `main`, and the stated
platform requirement. No build is needed for a documentation-only change.

### 1. `ci-baseline-and-ownership` - retain and prove the current gate

**Purpose:** establish that the project-owned Forgejo unit and integration
checks are the required merge gate before any migration changes CI.

**Includes:** at most, clear workflow naming/triggers, explicit required-status
documentation, and a minimal CI-only correction needed to make the current
workflow reliable. It keeps `.forgejo/workflows/test.yml` and its npm test
commands as the authoritative test path.

**Excludes:** Kennel reusable-workflow adoption, Deno, flake replacement,
application dependencies, and GitHub/Railway deletion.

**Verification:** demonstrate a passing PR; deliberately make a unit test fail
and confirm the unit check fails; deliberately make an integration test fail
and confirm the integration check fails; then restore the branch and confirm
the normal checks pass. Verify the expected statuses are protected/required in
the repository settings if the team uses branch protection.

**Decision required - CI authority:**

| Choice | Consequence |
| --- | --- |
| **A. Retain project-owned Forgejo tests as the merge gate (recommended initially).** | Existing coverage and failure diagnostics remain visible and reproducible. Kennel may remain a deployment/build signal. |
| B. Use a pinned Kennel reusable workflow *in addition to* the owned tests. | Provides a migration trial while preserving a known gate; requires a reviewed immutable revision and proof of what it runs. |
| C. Replace owned tests with a pinned Kennel workflow. | Only appropriate after it is demonstrated to run equivalent unit and integration checks, database setup, and useful logs. |
| D. Use the Kennel workflow at `@main`. | Not recommended: required CI behavior can change outside this repository without review. |

Developer's choice: A

**Decision required - legacy GitHub/Railway workflow:** confirm whether
`.github/workflows/test-and-deploy.yml` still serves an active GitHub or Railway
environment. If it does not, deletion belongs in a separate, evidence-backed
cleanup PR after the current Forgejo/Kennel route is verified.

Developer's notes: Railway is not used for this project anymore - everything is done using Kennel. I believe this means that the .github directory can be removed entirely, and that test.yml is the workflow that currently runs on PRs, but confirm both of those by checking recent CI runs on the remote repo.

### 2. `kennel-platform-contract` - compatibility discovery, if needed

**Purpose:** turn "upcoming Kennel compatibility" into a specific, testable
requirement before production configuration changes.

**Includes:** a short issue/ADR or a very small documentation-only PR recording
the exact Kennel interface/version, what current configuration ceases to work,
the deadline, a vendor/platform-owner contact, and a migration acceptance
matrix. A throwaway local branch may be used to inspect module APIs but is not
merged.

**Excludes:** migration of `flake.nix`, `devenv`, CI, package manager, auth, or
dependencies.

**Verification:** obtain confirmation from the Kennel maintainers and run the
identified compatibility check against current `main`.

**Decision required:** is a Kennel module migration actually mandatory? If yes,
provide the required interface/version and deadline. If the current setup is
supported, defer migration rather than create churn.

Developer's notes: Something about Kennel does have to change, since DevOps version changed which has caused this project's Kennel to not work correctly. For example, preview deployments do not work anymore since this project has not updated Kennel. I do not know much about Kennel, so look into what exactly needs to change. You can reference PR 103 for this.

### 3. `kennel-flake-migration` - narrow runtime/development configuration migration

**Purpose:** migrate only the supported Kennel/Nix interface identified in step
2, while retaining the application's current runtime behavior.

**Includes:** only the necessary `flake.nix`, lockfile, and narrowly related
development configuration changes. Preserve the current Node/npm application,
Prisma version, startup migration behavior, environment-variable mapping,
health endpoint, PostgreSQL service expectations, and custom Prisma engine
handling unless a specific, tested replacement is necessary.

**Excludes:** Deno, Next/React/Tailwind/Zod upgrades, authentication changes,
Calendar refactors, UI code, test rewrites, and CI replacement. If a large
runtime-package rewrite is required, split it into item 4 instead.

**Verification:** fresh checkout; `nix develop`/the agreed development entry
point; local PostgreSQL startup; `npm ci`; typecheck/lint; unit and integration
tests; `nix flake check`; package build for every team-supported target; and a
Kennel preview smoke test (health endpoint, app load, login redirect, and a
non-destructive authenticated route if credentials are available).

**Decisions required:**

| Question | Options to choose from |
| --- | --- |
| Development environment | Retain `devenv` as the supported team workflow; migrate to a plain flake only if the team explicitly prefers it and onboarding is updated. |
| Supported systems | Keep current Linux deployment targets only; or add/retain macOS developer support if the team needs native Nix development there. |
| Platform dependency updates | Pin a reviewed Kennel/module revision for repeatability; use a moving branch only with an explicit documented exception. |
| Prisma engine approach | Keep the proven compatibility package; replace it only after a clean build and test matrix demonstrates that the upstream engine/version works. |

Developer's notes: Explain each of these questions and options in more detail and explicitly compare them to both what the current main does and what PR 103 does, and the benefits/disadvantages or each.

### 4. `nix-package-build-cleanup` - only if item 3 cannot remain small

**Purpose:** isolate a substantive deployment-package/build-recipe change from
the Kennel module interface migration.

**Includes:** only the application package derivation, runtime wrapper, Prisma
engine provisioning, and their build/smoke coverage.

**Excludes:** CI, developer-shell policy, Deno, framework upgrades, auth, and
product code.

**Verification:** reproducible clean build; inspect the generated runtime
closure; start it with a disposable migrated database; call health; exercise
startup migration idempotence; and deploy a preview. Record the rollback
artifact or prior configuration.

**Decision required:** decide whether this is separate from item 3 after an
initial implementation sketch. Keep it separate if the diff would otherwise
hide a runtime behavior change.

Developer's notes: Respond to item 2 notes first, then we will address this.

### 5. `ci-kennel-transition` - only after platform parity is proven

**Purpose:** adopt a shared Kennel check, if the team selects it, without
silently losing project-specific tests.

**Includes:** the one workflow transition approved under item 1, a pinned
reusable-workflow revision, and documentation of the commands, database
services, caches, logs, and required status names it supplies.

**Excludes:** application/toolchain migrations and deletion of fallback tests
until parity has been observed on real PRs.

**Verification:** run both old and new paths on at least one representative PR;
verify unit, integration, schema-migration, and failure behavior; compare
timing/log visibility; and only then remove a redundant path in a follow-up PR.

**Decision required:** how many successful representative PRs, and for how
long, must the parallel path run before the old project-owned workflow can be
removed? Recommended: retain it through at least one branch containing a
database migration and one ordinary application change.

Developer's notes: I this required given my previous choices?

### 6. `toolchain-deno-evaluation` (or no PR)

**Purpose:** determine whether Deno is genuinely required by an approved
Kennel interface rather than accepting it as incidental change from #103.

**Includes if required:** only the package-manager/runtime transition, lockfile,
script translation, developer onboarding, and CI command parity. It must not
also upgrade application frameworks or rewrite auth.

**Excludes:** all application behavior changes.

**Verification:** clean installation from the lockfile; all current commands
(`dev`, build, typecheck, lint, unit, integration, Prisma generation/migration)
run with documented equivalents; tests intentionally fail when expected; and
the Nix package/preview succeeds.

**Decision required - package manager:**

| Choice | Consequence |
| --- | --- |
| **A. Keep npm (recommended unless Kennel requires otherwise).** | Preserves the current lockfile, scripts, contributor workflow, and CI behavior. No PR is needed. |
| B. Add Deno only for a narrow platform hook. | Leaves application dependency ownership in npm but adds a carefully documented boundary. |
| C. Migrate the whole project to Deno. | Requires an explicit team decision, full command parity, developer migration guide, and its own review cycle. |

Developer's notes: What is Deno? Why would it be necessary vs not? What are its benefits/drawbacks?

### 7. Separate product modernization proposals - not part of Kennel work

None of the following is necessary merely because it appears in #103. Each
needs its own motivation, owner, decision record, and PR(s):

- **Framework upgrades:** Next 14 to 16 and React 18 to 19. First document
  compatibility requirements and upgrade one compatible set at a time.
- **Tailwind 3 to 4:** separate because it changes CSS build behavior and needs
  visual checks at desktop, tablet, and mobile sizes.
- **Zod and other dependency majors:** isolate API/validation effects and add
  regression tests for affected schemas.
- **Lint/format configuration:** perform only as a low-noise dedicated cleanup;
  do not mix formatting with behavioral work.
- **UI/component/hook restructuring:** create feature-owned issues with user
  benefit and visual acceptance criteria. Do not merge bulk formatting/refactor
  churn as a platform dependency.
- **Calendar service rewrite:** keep the current server-side OAuth design unless
  there is a separately approved problem statement. Any Calendar change must
  satisfy `docs/google_calendar.md` and its integration tests.

Developer's choice: Take note of these changes, but we will decide after everything else if they are actually necessary. If they are, each will be its own PR with human input and review.

### 8. Authentication assessment - explicitly separate and currently deferred

PR #103 removes Better Auth, introduces custom OIDC/session code, adds four
auth endpoints, changes the client contract, and deletes all existing sessions
and Better Auth account/verification tables. It does not add a focused auth
test suite sufficient for that security-sensitive replacement.

**Default recommendation:** retain the current Better Auth/Keycloak integration
and make no authentication change as part of this migration.

If the team decides an auth replacement is needed, make it a project-owned
initiative with these stages: an RFC/discovery branch; a reviewed protocol and
threat model; migration/backfill/rollback design; then an implementation PR or
small series. Required coverage includes login, callback state/nonce/PKCE,
redirect validation, session creation/renewal/logout/expiry, unauthorized API
access, multiple users, Keycloak errors, and migration behavior. A deployment
rollout must state whether users will be signed out and how the team will
recover from an invalid migration.

**Decision required:** choose one of: (A) freeze current auth during this
platform work (recommended); (B) open a separate authentication discovery
issue; or (C) name a concrete product/security requirement that requires a
replacement now.

Developer's choice: A, but note it as something to investigate after the rest of the work here is done.

## Explicitly out of scope for the first platform branch

The first Kennel compatibility PR must not include:

- migration from npm to Deno;
- any Next, React, Tailwind, Zod, Prisma, or unrelated dependency major upgrade;
- a Better Auth/Keycloak replacement or destructive auth-table migration;
- Calendar behavior changes;
- feature/UI refactors, bulk renames, or reformatting;
- deletion of a CI/deployment workflow until its active ownership and
  replacement have been proven; or
- lockfile rewrites unrelated to the selected platform dependency.

## Definition of done for each implementation PR

Before requesting review, the author should attach:

1. The approved decision/issue and a concise statement of what is deliberately
   not in the PR.
1. A list of changed contracts: local setup, build, CI, deployment, environment
   variables, database, authentication, or user-visible behavior.
1. Passing local evidence for the applicable commands: `npm run test:unit`,
   `npm run test:integration`, typecheck, lint, `nix flake check`, and package
   build. Commands may change only after their replacements are approved and
   documented.
1. New tests for new behavior, with database-backed tests in
   `test/integration/` and non-database tests beside source or in `test/unit/`.
1. A Kennel preview result and a manual smoke-test checklist appropriate to the
   change. Calendar/auth changes require their dedicated manual scenarios.
1. A rollback statement. Any schema change must include data preservation,
   deploy ordering, and failure recovery.

## Decisions requested from the project lead

Please record selections below (or provide them in the PR/issue discussion)
before implementation begins:

1. Is a Kennel module migration mandatory? If so, what exact platform change,
   version/interface, and deadline require it?
1. Which CI authority option from item 1 should the team use? Is the legacy
   GitHub/Railway workflow still active anywhere?
1. Is npm to remain the project package manager, or is Deno explicitly required
   for a stated Kennel capability?
1. Should `devenv` remain the supported team development workflow? Which
   operating systems must be supported for development and deployment?
1. Do you approve freezing the current Better Auth/Keycloak implementation and
   deferring #103's auth/database migration?
1. Are any framework/dependency upgrades required by a separate issue, security
   advisory, or platform constraint? If so, which one should be planned first?
1. What preview/manual-acceptance scenarios and rollback threshold should be
   required before a platform configuration change is merged?

Once these decisions are made, create only the first approved branch in the
sequence. Re-evaluate the remaining items after it merges; the evidence may
make later branches unnecessary.

Developer's notes: All questions are answered in their specific sections.
