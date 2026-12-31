# PR #103: Living Research and Implementation Plan

**Status:** research and planning in progress. Design choices marked pending
need the project lead's input before their dependent implementation begins.

This document builds on [the decomposition and decision record](pr-103-decomposition-plan.md),
including the developer's answers there. Update it as evidence and decisions
arrive; the sequence and implementation may change. The CI branch was merged
as PR #111; future branch names remain proposals.

**Current status:** PR #125, the combined Kennel and pnpm migration, was
merged and deployed. The lead confirmed production sign-in, retained profile
details, and creation of a group that appeared in Google Calendar. These checks
confirm those observed flows; they do not establish backup or restore readiness.
Kennel's intermittent service replacement failure and missing PR comment were
identified as platform issues for the DevOps team. The next planned work is the
separate public-configuration investigation and PR in workstream 3A. Next 16,
Zod, the OIDC authentication replacement, several focused dependency updates,
and Railway workflow removal were also merged; lint cleanup remains last.

**Current branch and verification constraints, December 23:** Kennel research
is on `research-kennel-migration`, stacked on `upgrade-zod-4` (`9f381f3`),
which is stacked on `upgrade-next-16` (`519b8ce`). ScottyLabs sign-in is down:
the lead cannot currently push, open or merge Forgejo PRs, or verify a real
local sign-in. The app's homepage can be checked locally. Continue independent
research and local verification now; once sign-in is restored, push, fully
verify and merge each branch in its original order. Revalidate descendants if
an earlier branch changes. Do not interpret local checks as Forgejo CI,
authenticated application verification, or a deployed preview.

**December 27 access update:** the lead reports ScottyLabs login is available
again. Resume real local sign-in and Calendar checks, push and review the Next
and Zod branches in order, and observe their actual Forgejo checks. The Kennel
branch is still an unfinished checkpoint: finish the cache, development setup,
and verification before treating its PR as ready. Confirm preview behavior and
production data safeguards before merging the Kennel migration.

**Earlier direction:** the lead reports that the Next 16 and Zod PRs merged
without additional changes and local `main` was pulled. On this checkout,
`main` points at `9f381f3` and is an ancestor of the Kennel checkpoint, so no
rebase is needed. Continue in order: implement and test a writable Next cache,
complete developer setup, verify pnpm and the Nix package, then run available
Forgejo and nixbot checks. Keep production identity, backups and preview gates.
The lead selected a 256 MB limit for the optimized-image cache; set Next's
`images.maximumDiskCacheSize` to 256,000,000 bytes. This bounds image-cache data,
not all other Next caches or total runtime disk use. A disposable macOS
standalone build served a test image twice from a writable temporary tree made
with symlinks to package files; the second response reported a cache hit. It did
not exercise Linux or systemd. Implement an isolated runtime directory per
process, preserve compiled artifacts as symlinks, copy the standalone entry
script so Next uses the writable runtime location, forward termination, and
remove the temporary tree on exit. Supply coreutils and findutils via the
package wrapper's PATH instead of relying on the host. Start `.next/cache` empty rather than symlinking packaged cache entries, and
copy any packaged `server/route-cache` seeds as writable files so later writes
cannot follow a symlink into the Nix store. Test both behaviors and preserve the
package originals. Test real image responses and cleanup; check
other Next cache writes and build-seed behavior. The runtime layout is ephemeral
and not shared between processes; other caches are not bounded by the image
limit. Continue by documenting the Kennel Nix/Pitchfork/pnpm
workflow and the opt-in local PostgreSQL transfer, preserving the old devenv
files until the replacement is actually verified. The initial `scripts/run-packaged-server.sh` implementation and flake
wrapper now create an ephemeral writable symlink tree and remove it on exit.
On macOS with dummy values and the pre-existing standalone prototype (before
the new 256 MB configuration), the script returned health 200, an image 200
with cache MISS followed by 200 HIT, and removed the runtime directory after
interrupt. This was not a Nix build, Linux test, read-only-store test, or test of
the 256 MB eviction limit. Three unit tests pass for the runtime tree with read-only source directories,
immutable package file access, fresh runtime cache, copied route-cache seed
writes, exit status, signal forwarding and cleanup. The seed tests check that
package originals remain unchanged. Other cache writes and Next's full seed
promotion behavior still need targeted testing. The `cp -rs` startup cost and signal handling must be
validated on Linux and systemd.

**Earlier development-shell attempt:** an isolated macOS `nix develop`
attempt could not use `https://cache.scottylabs.org`: the Nix daemon reported
that the substituter and signing-key setting were not trusted for this user.
The first attempt also hit a source-fetch connection reset; a retry compiled
multiple platform tools locally and was stopped to avoid sustained resource
use. The shell and Pitchfork services have therefore not been verified. The
[ScottyLabs local-development guide](https://docs.kennel.scottylabs.org/guides/local-development/)
says to configure the cache and key in the system Nix daemon and restart it;
the lead has since made that change and the retry entered the shell successfully.
Accepting the project's flake config alone did not configure the daemon.
A synthetic PostgreSQL 18
to 19 backup and restore succeeded with disposable clusters. The new README
workflow and local-data instructions are drafted but real shell entry,
Pitchfork, OpenBao, and old project-data migration remain unverified.

**December 28 cache setup:** the lead added the ScottyLabs cache settings to
this Mac's Nix daemon and restarted it. `nix config show substituters` and
`nix config show trusted-public-keys` now list the expected cache and signing
key. Retry the isolated shell and services. Document the following one-time
configuration for developers whose Nix/Lix daemon does not already have it:

```text
extra-substituters = https://cache.scottylabs.org
extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY=
```

Add or merge these settings in `/etc/nix/nix.conf` without removing existing
values, then restart the daemon: macOS `sudo launchctl kickstart -k system/org.nixos.nix-daemon`; Linux/WSL2 `sudo systemctl restart nix-daemon`
where systemd is used. Follow the platform guide for other installations and
check both settings with `nix config show`. They are machine setup, not commands
to repeat every shell session. Update README and the development guide to cover
all changes to setup, services, secrets, tests, hooks and local-data transfer;
validate commands before presenting them as proven.

**December 28 development-shell results:** after the lead configured the cache,
an isolated `nix develop` entered successfully, fetched from ScottyLabs,
installed frozen-compatible dependencies without changing the lockfile, and
provided Node 24.22.3, pnpm 12.9.0, Pitchfork, and the migration command. The
configured hooks contain the expected project TypeScript checker and local unit
hook; the temporary lint/format hooks are absent and `AGENTS.md` is excluded
from the punctuation hook. With dummy secrets, Pitchfork's PostgreSQL setup,
all eight migrations, Next type generation, and TypeScript passed; isolated
services were stopped afterward. A full `pitchfork start --local` could not
start its Ricochet instance because an existing user-owned Ricochet already
listened on fixed port 8090. The existing service was not stopped. The real
OpenBao login, new Ricochet instance, real app sign-in, Linux package build,
nixbot and Forgejo checks remain unverified. Update contributor instructions
to explain the port conflict and avoid claiming full end-to-end parity.

**December 28 shared-check baseline:** the actual shared `.#ci` command ran in
an isolated macOS checkout with network access and failed all three checks.
The link checker reported one failed link in this plan; the cited link now
redirects to an unrelated site, so the obsolete citation was removed. A repeat
of the exact link checker passed all 74 links. The OSV
scanner reported 148 matches across 28 package/version combinations (26 names;
5 critical, 49 high, 79 medium, 12 low, 3 unknown), including existing Axios and Better Auth
versions; these are lockfile matches, not confirmed exploitable deployments.
All 148 reported package/version matches also occur in the npm lock on local
`main`; this comparison does not establish whether every affected dependency
is reachable in production. The lead was asked whether to investigate targeted
remediation before Kennel, investigate supported temporary exceptions, or first
review detailed findings.
Semgrep reported six blocking findings: four mutable action references in the
old Railway workflow, one in a test, and one in Calendar security code. All
three affected files match local `main`; the test finding concerns a helper in
a test file, while the Calendar finding needs separate security review. These
findings require review and a lead decision on sequencing versus exceptions;
do not silently suppress checks or perform unrelated package upgrades. Results
are a local snapshot, not actual Forgejo statuses, and must be rerun after
changes. The local configured hooks passed in the isolated shell, including
the project TypeScript check and unit tests. A Linux Nix dry run planned nine
build derivations; this Mac has no configured Linux builder, so it is not an
actual build. Use the restored Forgejo/nixbot runner for the real Linux checks
once the branch is reviewable and the lead authorizes publishing it.

## Goals and decisions already made

- December 29: investigate a separate local-development directory-check opt-in
  on `local-directory-development`, based on `origin/main`. A real CMU
  directory connection times out on the lead's computer after sign-in. The
  opt-in retains sign-in, only applies to loopback development, and does not
  store a bypass result; production eligibility remains enabled. Verify the
  real signed-in local flow before merging, then bring the focused change into
  other active branches as appropriate. The separate Better Auth investigation
  remains on `investigate-better-auth`.

- December 29: the lead chose one compatible non-authentication lockfile
  refresh, followed by separate investigation of the remaining glob and
  minimatch advisories. Keep Better Auth and its dependencies `defu` and
  `kysely` in their separate investigation; do not force major versions or
  add overrides without a further decision. Verify the lockfile changes,
  tests, typechecking, production build, Nix package and actual Forgejo CI.
  Integrate the eventual PR into Kennel and refresh and verify pnpm under the
  already chosen release-age policy.

  On `refresh-remaining-security-lock`, the npm lock is identical to the
  tested research lock: OSV fell from 31 to 19 package/advisory matches,
  with no new advisory IDs. Fourteen Better Auth matches, two auth dependency
  matches, one glob and two minimatch matches remain. No direct dependency,
  Better Auth package, forced override, or application code changed. Clean npm
  install, 157 unit tests, seven integration tests with all eight migrations,
  Next type generation, TypeScript, production build and standalone homepage,
  health, and unauthenticated Calendar smoke checks passed. The x86-64 Linux
  Nix package built under Docker emulation with Nix sandboxing and syscall
  filtering disabled; the existing Prisma OpenSSL-detection warning persisted.
  Forgejo CI, deployed runtime and signed-in behavior remain to be verified.
  After merging, investigate the three remaining glob/minimatch matches
  separately.

- December 29: the lead approved a focused refresh of the indirect Undici and
  parse5 dependencies from current npm-based main. Review the full lockfile
  delta and Node compatibility; verify a clean install, tests, typechecking,
  build, security scan, Nix package and Forgejo CI. After it merges, integrate
  it into Kennel and refresh and verify pnpm under the existing release-age
  policy. Better Auth remains a separate investigation.

  On `refresh-undici-parse5-security`, only three resolved npm packages
  changed: Undici 7.29.1 to 7.30.5, parse5 8.0.1 to 8.1.1, and entities
  8.1.0 to 9.0.0. The npm OSV scan of the exact lock fell from 40 to 31
  matches (39 to 30 distinct IDs), with no new matches. A clean npm install,
  157 unit tests, seven integration tests with all eight migrations, route
  type generation, TypeScript, the production build, and standalone homepage,
  health and unauthenticated Calendar smoke checks passed. A separate pnpm
  prototype also fell from 40 to 31, but inherited three unapproved PostHog
  release-age exceptions in its disposable research copy. The x86-64 Linux
  Nix package built under Docker emulation with Nix sandboxing and syscall
  filtering disabled; the previously observed Prisma OpenSSL-detection warning
  persisted. This does not establish deployed runtime behavior. Forgejo CI and
  real signed-in flows remain to be checked.

- December 28: after merging the indirect security refresh, the lead approved
  a separate Vite/Vitest security update from main. Review compatible versions
  and actual lockfile effects, avoid unrelated dependency upgrades, and verify
  installation, tests, typecheck, build, Nix packaging, scanner results and
  Forgejo CI. Bring the merged result into Kennel and refresh its pnpm lock
  under the existing release-age policy; Better Auth remains a separate
  investigation.

  On `upgrade-vite-vitest-security`, the direct Vitest minimum is 4.1.12 and
  the npm lock resolves Vite 8.4.6. The lock includes the corresponding
  Rolldown and other compatible dependencies; no application code changed.
  The lock was resolved using npm 11 after npm 10's resolver failed in the
  research prototype; a clean npm 10 install under Node 22 passed, and the
  project package-manager declaration did not change. OSV Scanner reported
  50 to 40 npm package/advisory matches, removing seven Vite, two Vitest
  mocker and one source-map-js match, with no new matches. All 157 unit and
  seven integration tests, route type generation, TypeScript, the production
  build and standalone homepage/health/unauthenticated Calendar smoke tests
  passed. A disposable combined pnpm prototype went from 49 to 40 matches;
  it inherited three temporary PostHog release-age exceptions used only for
  research. The actual Kennel lock still needs a policy-compliant refresh
  after PostHog ages, followed by testing and scanning. The x86-64 Linux Nix
  package built under Docker emulation with Nix sandboxing and syscall
  filtering disabled; the existing Prisma OpenSSL-detection warning persisted.
  This does not verify the deployed runtime. Forgejo CI and real signed-in
  behavior remain to be verified.

- December 28: the lead approved a focused refresh of indirect `brace-expansion`,
  `minimatch`, `cross-spawn`, and `qs` dependencies from the current npm-based
  main. Keep the Better Auth investigation and Vite/Vitest work separate.
  Review the full lockfile delta, update the Nix dependency hash, scan for
  advisories, and verify clean installation, tests, build, packaged Linux and
  Forgejo CI. After merge, bring the update into the Kennel branch, refresh
  its pnpm lock under the existing policy, and repeat the shared checks.

  On `refresh-security-transitives`, an npm 10 lockfile-only refresh moved
  `brace-expansion` 2.0.1 to 2.1.8, `minimatch` 9.0.5 to 9.0.9,
  `cross-spawn` 7.0.6 to 7.1.2, and `qs` 6.15.0 to 6.17.2, with related
  transitive changes. The scan of this exact lock fell from 78 to 50
  package/advisory matches and from 67 to 49 distinct IDs; no new advisory
  IDs appeared. Two existing minimatch advisories remain on its newer version.
  Clean install, 157 unit tests, seven integration tests with all eight
  migrations, Next type generation, TypeScript and production build passed.
  Standalone smoke tests returned 200 for the homepage and health endpoint,
  and 401 for unauthenticated Calendar status. Real signed-in flows and
  Forgejo CI still need verification. The x86-64 Linux Nix package built in
  Docker emulation with Nix sandboxing and syscall filtering disabled; this
  confirms the package build and hash, not the deployed runtime.

- December 28: the lead approved a focused `posthog-js` browser dependency
  update from the current npm-based main before returning to Kennel. Keep
  `posthog-node` and the analytics architecture unchanged. Review lockfile
  effects and release notes, test provider/event integration and existing
  application behavior, rerun security scans, tests, typechecking and build,
  and verify real analytics and Forgejo CI when available. After merge, bring
  the result into the Kennel branch and refresh its pnpm lock and checks.

  On `upgrade-posthog-browser`, the npm lock resolves `posthog-js` 1.467.14
  from the `^1.467.13` range; `posthog-node` remains 5.21.1. The earlier
  pnpm prototype selected 1.467.13 under its release-age policy, so repeat
  pnpm resolution and verification after this PR merges rather than assume
  the same version. PostHog's [JavaScript SDK documentation](https://posthog.com/docs/libraries/js)
  explains that Study's existing dated `defaults` value selects a configuration
  snapshot; it is unchanged by this PR, although other SDK behavior can change.
  A clean npm install, 157 unit tests, seven integration tests with eight
  migrations, route type generation, TypeScript and a production build passed.
  Provider tests use the real React provider and consumer but stub the SDK's
  initialization and capture methods; they do not demonstrate event delivery.
  A standalone server returned 200 for the homepage and health endpoint and
  401 for an unauthenticated Calendar status request. The x86-64 Linux Nix
  package built under Docker emulation with Nix sandboxing and syscall
  filtering disabled; this does not verify the deployed runtime. The npm OSV scan fell
  from 106 to 78 matches (23 DOMPurify, three protobufjs and two OpenTelemetry
  removed, none added). Semgrep auto on this main-based branch still reports
  the two known main findings in the feed test and Calendar security code and
  a partial privacy-page parse; the fixes are in the in-progress Kennel work.
  Real signed-in flows, analytics delivery and Forgejo CI still need verification
  before merge.

- December 28: after the Hono and Railway PRs, the lead selected a separate
  focused Axios security update before returning to the Kennel migration.
  Keep npm and current CI on this branch, update the Nix npm dependency hash,
  assess the actual lockfile and advisory changes, and verify course-list
  behavior and the full available checks. Other dependency updates remain
  separate decisions. After this PR merges, bring it into the Kennel branch
  and regenerate its pnpm lock before repeating the shared checks.

  Implementation on `upgrade-axios-security`: Axios 1.23.0, its npm lockfile,
  and the corresponding Nix npm dependency hash are updated. A regression
  test exercises the installed Axios response handling for the course catalog.
  Clean npm installation and Prisma generation, 155 unit tests, seven integration
  tests with all eight database migrations, route type generation, TypeScript,
  and a production build passed with Node 22. A standalone smoke test returned
  200 for the homepage and health endpoint, and 401 for an unauthenticated
  Calendar status request. The npm OSV scan fell from 144 to 106 package/advisory
  matches (35 Axios, two form-data, and one follow-redirects removed; no new
  matches). The x86-64 Linux Nix package built successfully under Docker
  emulation with Nix sandboxing and syscall filtering disabled; this confirms
  the package build and hash, not the deployed runtime. Remaining advisories
  require their own review and decisions. Real login, course loading, and
  Forgejo checks remain to be verified.

- December 28: upgrade Hono directly to version 5 in a focused PR based on
  current `origin/main`, before returning to the Kennel/pnpm migration. Preserve
  API behavior, add Calendar authentication and origin regression tests, and
  verify the lockfile, unit and integration tests, typecheck, build, and actual
  Forgejo checks. Check local application behavior as access permits. The lead
  chose Node 22.13 or newer (the existing jsdom test dependency requires it)
  and Node 22 in `.nvmrc`, matching the existing CI and devenv major. After
  this PR merges, integrate it into the Kennel branch and regenerate and verify
  its pnpm lock and Nix hash.
  Other dependency scanner findings are separate and will not all be resolved
  by this PR.

  Local verification on the Hono branch: a clean `npm ci` and Prisma generate
  succeeded under Node 22; TypeScript and Next route type generation passed;
  the unit suite passed 154 tests, and the integration suite passed seven tests
  using a disposable PostgreSQL database after all eight migrations. A
  production build succeeded with placeholder configuration, and its standalone
  server returned 200 for the homepage and health routes and 401 for an
  unauthenticated Calendar status request. OSV Scanner 2.7.0 reported 159
  package/advisory matches in the original npm lockfile and 144 after the Hono
  update: the 15 removed matches were all Hono, with no new matches. Lint reports
  the same 22 errors and 10 warnings as main; cleanup remains deferred to its
  own workstream. The new Nix npm hash was generated with `prefetch-npm-deps`;
  the same tool reproduced main's previous hash from its original lockfile.
  The x86-64 Linux Nix package and npm dependency hash also built successfully
  in the existing official Nix container under emulation. Nix's sandbox and
  syscall filter were disabled for that container build; this does not replace
  the real Forgejo runner checks or a packaged-runtime test. The Next build
  logged a Prisma OpenSSL detection warning despite succeeding; verify the
  packaged runtime and engine configuration before relying on deployment. Real
  login, group actions, and Calendar flows have not been verified by the placeholder-
  configuration smoke test.

- December 22: make Next.js 16 the first focused PR, before Kennel migration.
  Keep npm and the existing development and CI setup; migrate only what Next 16
  requires. Verify tests, Forgejo CI and local app behavior before merging.
  Preview and production deployment remain blocked until a later Kennel PR;
  merging this upgrade alone does not remediate the running production service.
  Afterward, decide whether other dependency upgrades (including Zod) deserve
  independent PRs before migrating Kennel.

- December 23: implement a focused Zod upgrade PR after the Next branch and
  before the Kennel migration. Remove `@t3-oss/env-nextjs` if investigation
  confirms it is unused. Defer Axios and Prisma updates to the later full
  package audit and its focused PRs. Keep the Better Auth investigation in its
  existing workstream, including the lead's decision whether to update or
  replace it; do not silently choose either outcome.

- No platform team assistance is available during this two-week window. Treat
  platform-owner confirmations, production artifact inspection requiring their
  access, and any related mitigations as deferred; do not claim they occurred.

- Restore reliable Kennel preview and production deployments and establish a
  maintainable platform and contributor workflow for the team.

- Keep the project-owned Forgejo unit and integration workflow as the CI gate
  for now (choice A). The CI repair is merged in PR #111.

- Railway is no longer used by this project. Verify the old workflow's actual
  use, then prepare its removal separately from the Kennel migration.

- Retain the Better Auth and Keycloak architecture during platform work.
  Triage applicable advisories promptly; any library update or architecture
  replacement requires its own lead-reviewed decision.

- December 24: keep Prisma as Study's database toolkit. Preserve its existing
  schema, data access and migration behavior through the Kennel/pnpm work;
  evaluate a Prisma version update during the later package audit rather than
  silently changing versions as part of the platform migration.

- December 24: preserve Study's current public configuration in the combined
  Kennel/pnpm PR, then prepare a separate PR immediately afterward to adopt
  Kennel's public configuration where appropriate; see workstream 3A.

- Record #103's other modernization and refactoring changes for later review;
  if needed, each receives its own human-guided PR.

- Obtain the project lead's decisions on design alternatives before implementing
  them. The recommendations below are proposals, not choices on the lead's behalf.

## Long-term direction for the two-week maintenance window

The lead has clarified that this window can accommodate meaningful changes to
the team's setup. Prefer a coherent, maintainable target architecture over
retaining existing tools merely to minimize the first diff. Continue splitting
work into reviewable steps, but do not mistake a temporary compatibility bridge
for the desired final design. All target-architecture choices remain subject to
the lead's approval.

### Proposed target architecture

| Area | Long-term proposal | Reason and unresolved trade-off |
| --- | --- | --- |
| Platform and onboarding | Pursue Kennel's supported flake module and standard Nix/Lix, `nix develop` and Pitchfork workflow, subject to full-project validation. | The lead chose consistency with ScottyLabs and accepts WSL2 as the Windows development path. Investigate Intel Mac support separately if needed. Package manager and app changes remain separate decisions. |
| JavaScript runtime | Run the Next application, Vitest, and Prisma with Node. | This matches the existing app and #103 already uses Node for its server and integration tests. A package-manager change does not itself require changing the application runtime. |
| Package manager | Evaluate Node + pnpm as the leading platform-aligned candidate, against a properly integrated Node + npm alternative. Do not decide solely from an evaluation-only prototype. | Kennel's current Node module and pnpm build helper provide shared maintenance, while npm is familiar and already works. Migrating changes locks, scripts, installs, and potentially the standalone/Prisma package layout. See the comparison below. |
| Nix inputs | Prefer one reviewed, lockfile-pinned Kennel/nixpkgs set if the app package and Prisma engines work with it. | Reduces version drift and follows the platform's intended configuration. Keep separate pins only if testing demonstrates a concrete compatibility need, and document the owner and exit plan. |
| CI and checks | Retain Study's separate, explicit unit and integration jobs; add genuine platform-required network/security checks once understood and approved. | Project tests remain visible and failures stay attributable. The platform checks, nixbot builds, deployment status, lint, and typecheck need explicit ownership and failure policy. |
| Deployment and data | Declare the service and PostgreSQL resource through the supported manifest; preserve Better Auth, Ricochet, Calendar and existing data during the migration. | The deployment must be reproducible and observable by commit, with a tested preview, database continuity and rollback. Auth library maintenance is separate from replacing the auth architecture. |
| Maintenance | Establish tested updates for Nix inputs, Node, packages, security advisories, documentation, and supported developer systems. | The team needs a repeatable way to keep this working during the semester, not just a one-time migration. |

Except for the chosen Next 16 upgrade and Nix/WSL and combined pnpm/Kennel
direction, these are
recommendations, not approvals. The lead has approved the combined pnpm/Kennel
direction; do not remove `devenv`, change required checks, upgrade Better Auth
independently, or alter deployment resources until the lead chooses the
relevant remaining design in workstream 3.

### Package manager and runtime comparison

The team's decision is about dependency installation and developer tooling as
well as Nix packaging. Next.js supports both npm and pnpm in its
[installation guide](https://nextjs.org/docs/app/getting-started/installation).

| Option | Long-term advantages | Costs and proof required |
| --- | --- | --- |
| **Node + pnpm** | Aligns with Kennel's current `scottylabs.node` module and `buildPnpmPackage` helper, potentially reducing local Nix integration to maintain. pnpm supports a locked dependency graph and controls for dependency build scripts. | Study currently embeds npm and `package-lock.json` in CI, test runners, Prisma version checks, docs and the Nix build. Test the lock conversion without unintended version changes, Prisma lifecycle scripts, Next standalone output, symlink/native addon handling, and clean installs on the supported systems, including Windows via WSL2. The shared helper's default output installation must be checked against Study's standalone server and migration wrapper. The inspected Kennel helper selects Node 24 and pnpm 12, not Study's current Node 22; assess version compatibility explicitly. |
| **Node + npm** | Familiar existing scripts and dependency lock; Nix's `buildNpmPackage` is established and the current package evaluated as a Kennel service in the limited prototype. Avoids a lock migration. | Kennel's `scottylabs.node` integration currently expects pnpm and rejects `package-lock.json` when enabled. Study would own a small npm shell/build/check integration and maintain its compatibility as Kennel evolves. We have not yet built that integrated design on Linux. |
| **Deno tooling with Node where needed** | Uses Kennel's Deno conventions and build helper, as #103 attempts, and could align with projects using Deno-native tooling. | Adds runtime and package-layout complexity to a Node/Next/Prisma project; #103 still runs Node for important paths. Deno's [Node compatibility documentation](https://docs.deno.com/runtime/fundamentals/node/) notes special handling for native addons and lifecycle scripts. Its suitability here must be proven rather than inferred from its feature list. |

**Recommendation for exploration:** prototype the two Node options against the
same behavior and acceptance matrix, then make a lead-owned decision. Favor
pnpm if its platform integration works cleanly without compromising the
project's tests, Prisma migration, or deployment. Favor npm if the pnpm helper
requires more project-specific exceptions than a maintainable npm integration.
Neither conclusion follows from package-manager popularity or a single Nix
evaluation. Do not adopt Deno merely to match #103.

**Initial pnpm experiment (December 21):** In an isolated tracked-file copy,
`pnpm import` using Kennel's Node 24 and pnpm 12.9 generated a lockfile from
the npm lock. A subsequent frozen install did not complete successfully:
pnpm reported ignored dependency build scripts for Prisma and other packages
and exited with `ERR_PNPM_IGNORED_BUILDS`. The project's own `prisma generate`
postinstall did run, but that does not establish that all required dependency
scripts ran or that the resulting installation is correct. A future prototype
must review and explicitly configure any necessary approved scripts, compare
the resolved dependency graph, and rerun a clean install and full tests. This
experiment was on macOS, retained npm files, and did not test a Nix build or
deployment; it is not a completed migration or proof of parity.

Kennel's inspected Node module also configures a Vitest hook using
`vitest run --passWithNoTests`; it does not by itself establish Study's
unit-first, database-backed-integration-second contract. If adopting the module,
explicitly check discovery, required database setup, failure propagation,
duplicate execution, and no-tests behavior. Preserve the explicit Forgejo
test jobs until a separately approved replacement proves equivalent.

### Security and reliability triage: start now

On December 21, 2026, a read-only `npm audit --omit=dev` of the current
`package-lock.json` reported 39 dependency entries: 5 critical, 14 high, and
20 moderate. It flagged direct dependencies including Next `14.2.35` and
Better Auth `1.5.6`; the same application lock is present at the production
commit that Kennel reported running. These are registry advisory matches and
propagated dependency ratings, **not** proof that a specific deployed code path
is exploitable. `--omit=dev` does not by itself prove every listed package is
in the deployed standalone closure. Advisories and ranges can change.

Triage the direct high/critical findings promptly: record advisory, resolved
version, affected feature/preconditions, whether Study enables that feature,
exposure and deployment relevance, patched versions, mitigation and tests.
Examples to assess include the [Next.js advisory GHSA-2xp9-vwfh-vxw4](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4)
and [Better Auth advisory GHSA-965c-763c-88jm](https://github.com/advisories/GHSA-965c-763c-88jm).
Confirm the actual deployed closure and use of affected features before
claiming impact. If a finding is materially applicable, discuss mitigation and
prioritization with the lead promptly; the pending deployment may prevent even
a tested fix from reaching production. An appropriate, reviewed Better Auth
upgrade or patch is distinct from replacing its architecture. Do not run
`npm audit fix` or make a major upgrade automatically.

Also plan to resolve the existing typecheck and lint errors and the current
Next configuration's `ignoreBuildErrors` and `ignoreDuringBuilds` settings.
Choose when to make those checks required after establishing a clean baseline;
do not make a broken check green by silently excluding files.

#### Initial critical-advisory triage: December 22, 2026

A fresh read-only `npm audit --omit=dev` still reports 39 affected package
entries: 5 critical, 14 high and 20 moderate. Counts are package entries, not
39 proven exploitable defects. npm's production graph is not the same as the
deployed standalone artifact. No active security testing was performed.

| Registry severity and package | Evidence and preliminary applicability | Follow-up |
| --- | --- | --- |
| Critical: Next.js `14.2.35` | The lock matches three critical Next advisories. [GHSA-p293-qw3h-jr36](https://github.com/advisories/GHSA-p293-qw3h-jr36) requires Windows hosting; the existing Nix package targets Linux, though actual host details should be confirmed. [GHSA-2xp9-vwfh-vxw4](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4) and [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) concern image processing. Study uses `next/image`, its configuration does not disable optimization, and its npm lock does not list `sharp`. That absence does not prove what the deployed artifact loads or that the endpoint is safe. | Prioritize non-invasive inspection of the exact deployed artifact, Next's actual image handler, libraries and ingress. Ask the platform owner to confirm runtime and any mitigation. Assess supported patched versions and upgrade impact; do not infer a complete fix from one advisory. |
| Critical: Better Auth `1.5.6` | The [Magic Link advisory](https://github.com/advisories/GHSA-965c-763c-88jm) requires Magic Link plus OAuth, and the [provider advisory](https://github.com/advisories/GHSA-pw9m-5jxm-xr6h) requires legacy OIDC-provider or MCP plugins. At the running source commit, `src/lib/auth.ts` configures generic OAuth and Next cookies, not those plugins; it also selects cookie-backed state. The specified plugin preconditions are not present in this configuration. | Check any separately deployed auth service and other Better Auth advisories; assess a supported update independently of replacing the authentication architecture. Do not mark the whole library safe based on two advisories. |
| Critical: `vite` `8.3.0` | [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) concerns a network-exposed Vite development server. npm includes Vite via Better Auth's Vitest dependency even in the production dependency graph; Study runs Next, not a documented Vite server. Actual artifact contents and any separately exposed dev server remain unverified. | Avoid exposing unpatched Vite development servers. Check the resolved graph and plan a compatible fixed version; do not conclude production exposure from npm's classification alone. |
| Critical: `cross-spawn` `7.0.6` | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) concerns Windows batch-file execution. The intended production and WSL2 processes run on Linux; native Windows runs and actual runtime paths have not been inventoried. | Update the affected dependency where practical and validate dependency paths; do not treat the Windows-specific condition as evidence of a Linux production exploit. |
| Critical: `form-data` `4.0.1` | [GHSA-fjxv-7rqg-78g4](https://github.com/advisories/GHSA-fjxv-7rqg-78g4) has specific multipart-request preconditions. npm lists it under Axios. The only direct Axios application use found is a GET for a fixed course API URL; this does not rule out use through other libraries or actual deployed code. | Trace runtime dependencies and multipart usage before judging applicability; evaluate a tested dependency update. |

The currently served commit `2eef5b0` and current `main` have identical
`package.json`, lockfile, Next config, Better Auth config and Nix package source.
This establishes source/lock parity, not that production's exact dependency
closure or environment has been verified. Other high-severity findings,
including Axios and Next, remain to be triaged. Review a safe upgrade and
mitigation path with the lead; platform-owner coordination is unavailable for
the next two weeks. No fix has yet reached production.

**Deployment status recheck:** on December 22 the read-only Kennel branch
endpoint still returned `a9c72c0` pending with no failure stage, and reported
the older `2eef5b0` service running and healthy. Forgejo's public commit
statuses report successful nixbot evaluation and a successful build with
**zero attributes built**. [Nixbot build 94](https://nixbot.scottylabs.org/repos/gitea/ScottyLabs/study/builds/94)
likewise lists no attributes. The current source flake has no `checks` outputs
and does not expose Kennel's expected `checks.<system>.kennel` manifest. This
corroborates an empty build, not a successful application build, and strongly
supports a missing-artifact explanation for the pending deployment. It does not
prove the exact deployed Kennel revision or rule out additional issues.

The inspected Kennel architecture documentation describes a 15-minute
missing-artifact timeout, but the observed request remains pending much longer.
Do not assume that source describes the deployed version or its actual timeout
behavior. Kennel logs and deployed platform revision require access not
currently available; defer the platform-owner request until people return.
The lead has decided to complete the Next upgrade PR before the Kennel migration;
the running production service will not receive that upgrade until deployment
is restored. Do not alter live resources during triage.

#### Follow-up: upgrade choices and remaining exposure checks

**Next.js support:** as checked December 22, the [Next.js support policy](https://nextjs.org/support-policy)
lists 14 as unsupported, 15 as maintenance-supported through January 31, 2027,
and 16 as active LTS. Registry metadata listed 15.5.31 and 16.5.3 as available;
an audit recommendation is not by itself proof either resolves every advisory
or is compatible with this project. Recheck current releases and advisories
when selecting a version.

| Choice for lead review | Benefit | Costs and checks |
| --- | --- | --- |
| A. Migrate directly to a reviewed current Next 16 release (recommended target to investigate). | Active support and avoids migrating through a version with only weeks of remaining support. | Requires a real major-version migration and careful compatibility tests. React, Better Auth, Geist, lint tooling, caching, image processing and standalone Nix deployment all need verification. |
| B. Use a reviewed patched Next 15 release as a time-bounded bridge. | May reduce the initial jump if direct migration proves blocked; fixes can potentially ship earlier. | Requires an explicit owner and Next 16 deadline before January 31, 2027; two migrations may consume more effort. Verify that the chosen patch actually covers all relevant advisories and that the deployment path works. |
| C. Stay on 14 temporarily with a platform-owner-reviewed mitigation while preparing the upgrade. | May reduce immediate deployment churn if release capability is blocked. | Unsupported and not a complete vulnerability fix; suitable only as a documented, time-limited risk decision, with confirmed mitigations and ownership. |

**Concrete migration inventory:** Study uses synchronous `headers()` in
`src/lib/auth.ts`, synchronous `searchParams` in `src/app/login/page.tsx`, and
synchronous route `params` in `src/app/groups/[groupId]/page.tsx`. Next 15
introduces asynchronous request APIs, with temporary compatibility; Next 16
removes synchronous access. Update tests and verify sign-in redirects, protected
pages and group links, not just compilation. The current `geist` 1.3.0 package
declares a Next peer range below 15; its usage in `src/app/layout.tsx` needs a
compatible version or a lead-approved replacement. `next lint` is removed in
Next 16; the current ESLint 8 configuration needs a reviewed migration (registry
metadata for `eslint-config-next` 16.5.3 requires ESLint 9 or newer). The
Next 16 package declares React 18.2+ or 19 as peer-compatible, but that alone
does not establish App Router, React, library or end-to-end compatibility.
Review the [15](https://nextjs.org/docs/app/guides/upgrading/version-15) and
[16](https://nextjs.org/docs/app/guides/upgrading/version-16) migration guides,
including changed caching behavior. Do not enable new framework features as
part of the security update without a separate decision.

**Additional high-rated triage:**

- [Next GHSA-c4j6-fc7j-m34r](https://github.com/advisories/GHSA-c4j6-fc7j-m34r)
  concerns self-hosted Node servers and WebSocket upgrade handling. The
  production source packages a standalone Node server behind platform routing;
  whether untrusted upgrade requests reach it and applicable network egress
  controls are unknown. Ask the platform owner promptly to inspect ingress and
  consider the advisory's documented mitigations, without applying changes
  without approval. This is a potential exposure, not a confirmed exploit.
- [Zod GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
  matches the locked Zod 3 version. Calendar event endpoints parse incoming
  JSON and validate arrays with length constraints, after eligible-session and
  origin checks. Confirm upstream body-size limits and evaluate actual Zod 3
  behavior and advisory applicability in isolated tests; do not assume a
  schema `.max()` limits request parsing or that this proves exploitability.
  A move to Zod 4 may impact the older `@t3-oss/env-nextjs` integration.
- The [Better Auth account-linking advisory](https://github.com/advisories/GHSA-g38m-r43w-p2q7)
  requires email/password login in addition to OAuth; `src/lib/auth.ts` does not
  enable that mode. This is not a general clearance for other auth advisories.

**Artifact access:** the locally evaluated Nix derivation has a predicted
output path, but that output is not present in the local Nix store. This is not
an inspection of the running host's package. The public Kennel branch response
does not identify the deployed store closure or process environment. Ask a
platform owner for the deployed commit and store path, image-processing
libraries actually loaded, ingress/egress and request-size protections, Kennel
revision and logs. Do not request secrets or run active exploit tests.

**Lead decision:** migrate directly to Next 16 in a focused PR on the existing
npm and CI setup, without migrating Kennel. Keep necessary framework-related
dependency and API changes in scope; other upgrades need a separate decision.
Preserve the Nix package's ability to build where possible, without declaring
this a Kennel migration or claiming deployment works.

**Implementation and acceptance checklist:**

1. Create a focused branch from `main`, preserving the existing living-plan
   edits. Record baseline tests and any pre-existing lint/type errors.
1. Update Next and strictly necessary compatible dependencies, adapt removed
   and asynchronous APIs, and add regression tests for changed behavior.
   Preserve auth, Calendar, data, and routing semantics.
1. Run clean install, unit and PostgreSQL integration suites, standalone
   production build, relevant lint/type checks, and local app smoke checks.
   Record unavailable external services, credentials or platform-specific
   checks rather than assuming success. Verify Forgejo CI after PR creation.
1. Review diff and dependency/security audit. Merge only after the lead confirms
   tests, CI and local app work. Neither a passing PR nor a merge deploys it;
   production stays on its old commit until Kennel is fixed.
1. Reassess independent dependency PRs, then return to Kennel migration. Obtain
   unavailable platform-owner information once people return if still needed.

**Migration baseline:** on the focused `upgrade-next-16` branch, the original
unit suite passed (109 tests) and the original integration suite passed (7 tests,
with a temporary PostgreSQL instance outside the sandbox). Before migration,
`tsc --noEmit` reported one error in `feed/page.layout.test.tsx`; lint reported
six existing errors and three warnings with dummy configuration values. The
Next 16 App Router upgrade also requires React 19-compatible React Redux,
Redux Toolkit, date-picker, select, Geist, and ESLint packages; include and
verify these compatibility updates without mixing unrelated package work.
ESLint 10 is current, but the Next 16.5.3 lint config's `eslint-plugin-import`
peer dependency rejects it under strict npm resolution. Use compatible ESLint 9
for this migration without overriding peers; track its unsupported status and
revisit the toolchain when the upstream dependency supports ESLint 10.

**In-progress verification:** the upgraded unit suite passed 111 tests and the
PostgreSQL integration suite passed 7 using both local and CI-pinned Nix tools.
The date-picker regression also verifies date selection. TypeScript passed after correcting the
pre-existing test indexing error. Both default Turbopack and webpack production
builds passed outside the sandbox; the existing `ignoreBuildErrors` option means
build success alone is not typecheck coverage. A standalone server and the dev
server both returned 200 for health and homepage and redirected signed-out
`/login`, using dummy local configuration. This is not a verified real login,
Calendar integration, or production deployment. The updated lint command runs
but reports existing/newly surfaced issues; do not claim a clean lint result.
The local Nix npm dependency hash was recomputed and the Linux package dry-run
evaluated, but the package was not built and Forgejo CI has not been verified.
A December 22 production-dependency audit
of the candidate lock reports 36 package entries (4 critical, 12 high,
20 moderate), including Better Auth, Zod and Axios; Next was no longer listed.
These numbers do not characterize the currently deployed artifact.
The lead chose to keep the `AGENTS.md` file automatically generated by the
Next 16 development server rather than disable that standard behavior.
On December 23 the commit hook rejected two non-ASCII characters in Next's
generated managed text. The lead approved excluding only root `AGENTS.md` from
the `block-ai-slop` hook in `devenv.nix`; other hooks still apply. The generated
block is rewritten by `next dev`, so manually replacing the characters would
not be durable. Reassess this local devenv setting when migrating to Kennel.

**Local validation finding:** the lead observed a root `<html>` hydration warning
when dark mode is saved. The existing inline script intentionally adds `dark`
before hydration to avoid a light-theme flash, so server HTML and the browser's
initial DOM differ. Preserve that behavior and apply Next's documented targeted
hydration-warning escape hatch to the root element, with regression coverage
for dark/light hydration; this does not suppress warnings in descendants. Have
the lead verify the fix in their browser before treating local validation as
complete. The regression test reproduced the original warning for dark mode
before the fix; after the fix both dark and light hydration pass while
preserving the pre-hydration theme. The full unit suite now passes 113 tests
and a separate TypeScript check passes.

### Next decision: Zod security work versus Kennel first

**Status, December 23:** Next 16 was committed as `519b8ce` on
`upgrade-next-16`; it has not yet been pushed or reviewed in Forgejo. The
`upgrade-zod-4` branch starts from that commit and carries forward the
`pre-kennel-security-triage` research. The lead will
push and open the Next PR separately. Do not merge or deploy either branch on
the assumption that the parent PR has passed.

A fresh read-only `npm audit --omit=dev` on this branch reports 36 package
entries: 4 critical, 12 high and 20 moderate. These are registry matches, not
proof of production exploitability or of what is present in the deployed Nix
closure. Production is still on the earlier commit; neither the Next upgrade
nor a further dependency PR can reach it until deployment works.

**Zod evidence:** Study uses `zod` 3.23.8 directly to validate environment and
API input. The Calendar POST/PATCH handlers parse JSON and use schemas with
bounded arrays after eligible-session and origin checks. The
[high-severity advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)
lists versions below 4.6.6; its current description and title differ on whether
the collection is constrained, so do not rely on its wording alone. In a
small local synthetic check, a Zod 3 array schema limited to one element
produced 1,001 issues for 1,000 invalid elements; a locally installed Zod 4.6.7
produced one issue for the same sample. This was not a test against the app or
production, and does not establish practical exploitability, request-size
limits, or the actual deployed dependency closure. JSON is parsed before schema
validation, so a library upgrade alone does not establish a safe body-size
limit. Review upstream protections and sensible request-size handling separately.

The dependency graph contains more than one Zod: Study's direct 3.23.8,
Better Auth's nested 4.3.6, and a tooling copy at 4.6.7. Do not assume changing
the direct dependency repairs all copies. `@t3-oss/env-nextjs` 0.10.1 requires
Zod 3; a tracked-source search found no imports or `createEnv` calls, and the
actual environment schema lives in `src/env.js`. Its removal is a candidate,
not yet an approved decision. Verify all consumers, lock resolution, and
behavior before removing or upgrading it; do not force a global Zod override
across incompatible dependencies.

| Option for lead decision | Advantage | Cost and open questions |
| --- | --- | --- |
| A. Focused Zod 4 investigation/PR first, then Kennel (recommended if it stays bounded). | Addresses a high-rated library issue in input validation, preserves separate review, and validates the eventual deployable graph before platform work. | Delays restoring deployment; migration can change validation and error behavior, and a Zod-only PR cannot patch the running service. The Better Auth copy and request-size handling still need separate review. |
| B. Kennel first, then Zod. | Restores the ability to deploy and preview the already-committed Next security upgrade sooner. | May put an updated platform online with the existing Zod issue. Explicitly accept and record the temporary risk; require prompt follow-up and verify ingress protections when accessible. |
| C. Investigate Zod and Kennel concurrently in independent stacked branches; choose merge order after evidence. | Avoids blocking platform research on a major-version experiment and lets the lead compare readiness. | More branch/lock coordination. Never merge a child before its parent; rebase or rebuild and revalidate every PR after parent changes. |

**Lead-approved Zod PR:** compare Zod 3 and a current patched Zod 4
against the project's real environment, group/profile, and Calendar schemas;
write acceptance tests for valid and invalid input, bounds, defaults, coercion,
error handling and the small oversized-array case. Remove the t3 dependency if
the no-consumers investigation is confirmed; review Better Auth's separate Zod
copy without choosing its separate investigation's outcome, and perform a
strict-peer clean install, dependency-graph/audit review, unit/integration
tests, TypeScript, local app and Nix packaging checks. Review request-body
limits separately; don't assume `.max()` is a substitute. Preserve behavior and
do not change authentication or database schemas as part of this PR.

**Other candidates:** Axios 1.7.7 and its `form-data` 4.0.1 dependency have
registry advisories. Study's only direct Axios use found is a fixed-URL course
catalog GET, used in profile/course flows; direct multipart usage was not found,
but transitive/runtime usage and installed closure require verification. A
later full package audit can compare upgrading Axios with replacing this one use
with `fetch`, explicitly preserving HTTP error behavior and tests. Better Auth 1.5.6
also has critical-rated alerts; the two previously checked require plugins not
enabled in Study. Review all remaining advisories and upgrade compatibility
as a separate investigation/PR, including the lead's update-versus-replace
decision. Vite 8.3.0 is the transform and module tooling used by Vitest and
`@vitejs/plugin-react` for the unit and integration suites; `npm run dev` and
production use Next, not a Vite dev server. The dependency graph includes it
through Vitest and the React plugin, and Better Auth has an optional Vitest peer;
its presence in npm's production graph is not proof of deployed use. Its
network-exposed-development-server advisory remains a separate consideration
for the package audit. Prisma packaging compatibility is an input to Kennel
design; a Prisma update belongs to the later full package audit. None of these
audit labels alone establishes that an upgrade must precede Kennel.

**Lead decisions:** Zod first, then Kennel; remove the apparently unused t3
package if verified. Candidate implementation details and rollout choices
remain lead-owned. Axios and Prisma are deferred to the later package audit;
Better Auth's update-versus-replace investigation retains its workstream.

**Implementation research:** `git grep` at the Next parent commit found the t3
package only in `package.json` (apart from its lockfile); `src/env.js` uses Zod
directly. Zod 4 also changes some validation semantics. A local comparison
shows UUID-shaped nonstandard Calendar attempt IDs accepted by the old schema
can be rejected by Zod 4; Prisma's `CalendarAuthAttempt.id` defaults to a UUID,
but existing stored values were not inspected. Unsafe-integer group seat counts
previously passed Zod 3's integer check but fail Zod 4's; the database column is
an integer. The lead chose Zod 4's stricter UUID and safe-integer validation;
test standard Prisma-generated attempt IDs and rejection of nonstandard IDs
and unsafe seat counts. Existing database values have not been inspected.
Add tests against actual application schemas and routes, including bounded
arrays and environment defaults, before and after migration.

Comparing the actual Calendar event schema under both library versions also
found that Zod 3 accepts an offset such as `+0000`, while Zod 4 rejects that
format. The sampled `Z` and `+00:00` forms behaved identically. The lead chose
Zod 4's stricter offset format; regression tests cover accepted and rejected
forms. Study's current Calendar client emits `toISOString()` values ending in
`Z`, though external inputs and stored values have not been inventoried.
An additional comparison found that Zod 3 preserves whitespace around a URL
while Zod 4 trims it on successful validation; this can affect validated
environment values. The lead chose Zod 4's URL normalization; regression tests
cover the actual environment schema, including the provisioned `APP_URL` mapping.
The sampled ordinary group-create inputs and outputs match across versions;
the approved unsafe-integer rejection is an intentional exception.

**Implementation progress:** the tracked-source search confirmed the unused
T3 package and it was removed; the direct Zod dependency now targets 4.6.7.
A clean `npm ci --strict-peer-deps` succeeds, and `npm ls zod` shows all
currently installed consumers, including Better Auth, deduplicated to 4.6.7.
The Zod 3 baseline passed newly added group/profile API, Calendar event and
environment contract tests; with Zod 4 the same contracts and the lead-approved
stricter UUID and unsafe-integer tests pass. Real Calendar attendee and reminder
schema tests cover small oversized arrays without per-item issue lists. This is
not a request-body-size limit or evidence of the deployed service's exposure.
Verification on December 23: strict-peer clean install succeeded; 141 unit and
7 PostgreSQL integration tests passed using CI-pinned Node/PostgreSQL; a
combined `npm run test:all`, separate TypeScript check and the Next production
build passed. The build still
uses the pre-existing `ignoreBuildErrors`, so the independent typecheck is
important. A local standalone server with dummy configuration returned healthy
and successful homepage/session responses and the expected signed-out login
redirect. No real Keycloak sign-in or Calendar flow was tested. The updated Nix
npm dependency hash was computed and the Linux package dry-run evaluated; no
Linux build or deployment occurred. The read-only production-dependency audit
now reports 33 package entries (4 critical, 9 high, 20 moderate), with Zod and
the removed t3 package absent; other advisories remain. These counts do not
establish actual production exposure. Forgejo CI, real local flows, and review
of the stricter UUID behavior against existing data remain outstanding.

### Evaluation and rollout sequence

1. The Next 16 and Zod changes are committed on stacked local branches. Continue
   Kennel research on their descendant while ScottyLabs sign-in is unavailable.
   After service returns, push, review, verify and merge Next first and Zod
   second, including Forgejo CI and real local authentication and relevant
   flows. Platform-owner coordination remains unavailable for two weeks.
1. Produce comparable full-repository npm and pnpm prototypes on isolated
   throwaway branches or copies, with no real deployment and no lock updates
   that mix unrelated framework upgrades. Evaluate setup, exact package graph,
   current tests, native binaries, standalone output, migration wrapper,
   platform hooks and checks, and a Linux build for each. Compare results and
   present them to the lead.
1. After the lead chooses the target, write concrete PR boundaries and test
   plans. Each mergeable intermediate commit must retain working CI and a
   reproducible package. If package-manager and Kennel changes depend on one
   another, use explicitly stacked branches and validate the combined result
   before deciding merge order; do not leave `main` between incompatible locks
   and build commands.
1. Verify the chosen target on the supported developer systems and Linux, then
   use a real PR preview to test health, sign-in/sign-out, session continuity,
   representative group actions and Calendar relay/connection behavior. Add
   tests for observed gaps and document a new-contributor setup walkthrough.
1. Confirm safe production rollout, database backup/restore ownership,
   migrations and rollback with the lead and platform owner. Record the running
   commit before and after release. Merge/deploy only under the agreed gates.
1. Follow the Kennel PR with the separate public-configuration PR in workstream
   3A. Then finish Railway cleanup and other justified upgrades independently;
   record ownership and a review cadence for dependencies and platform pins.

**Lead input needed:** preferred npm-versus-pnpm approach after evaluation,
tolerance for a shared platform CI workflow alongside Study's tests, and the
desired priority/coordination for security triage. More detailed choices remain
in workstream 2; approval of the Nix/WSL direction does not approve those other
recommendations.

## Evidence collected so far

As checked on December 21, 2026, remote `main` is `a9c72c0` (merged PR #111)
and #103's head is `3af69ee`. Recheck both before creating a branch.

1. **Current CI:** `main` contains `.forgejo/workflows/test.yml`, which runs on
   PR open/reopen/synchronize, runs unit tests first, and runs PostgreSQL-backed
   integration tests after unit success. The [recent runs](https://git.cmu.dev/ScottyLabs/study/actions)
   confirm `test.yml` was invoked for ordinary PRs. Runs #223-225 failed and
   #226 was cancelled; run #200 succeeded on October 31. In [run #225](https://git.cmu.dev/ScottyLabs/study/actions/runs/225),
   unit passed and integration failed. Logs for #225 and #224 show `devenv: command not found` before integration tests ran. The merged CI repair was
   verified on Forgejo in [run #228](https://git.cmu.dev/ScottyLabs/study/actions/runs/228):
   109 unit tests and 7 integration tests passed. Required branch-protection
   settings have not been verified; the unauthenticated API returned HTTP 401.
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
   PR #111 received no `kennel/deploy` status or preview comment. Its nixbot
   result reported `0 attributes built`, as did the older `main` commit that
   had a healthy Kennel deployment, so the count alone does not prove a cause.
   Another recent PR's `kennel/build` status said no services or static sites
   were defined. Kennel's branch record subsequently confirmed the merged
   commit was pending while the previous production deployment was healthy.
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

1. **Completed:** repair project-owned CI in [PR #111](https://git.cmu.dev/ScottyLabs/study/pulls/111).
   Forgejo passed both test jobs; the remaining verification limits are below.
1. **Next:** investigate missing Kennel previews and whether merged commits
   deploy, while triaging production dependency advisories. Compare the deployed
   platform contract, current `main`, and #103; evaluate long-term candidates.
1. Present the full-repository npm and pnpm results, Kennel options, and
   security findings to the lead. After designs are chosen, implement and
   verify them in focused branches or a reviewed stack.
1. Review the separate Railway workflow cleanup and verify its PR statuses and
   any accessible branch-protection settings before merging.
1. Revisit package-build separation, authentication, and other modernization
   only when platform evidence or a separate project need makes them relevant.

Each branch starts from the then-current approved base, not #103. Recheck status
and preserve existing work before switching branches; no branch, remote setting,
or deployment is changed by this plan.

## Workstream 1: diagnose and restore project-owned CI

**Status:** implementation merged as PR #111 on December 21, 2026, at
`a9c72c0`; Forgejo passed both test jobs. The lead selected option B: retain the
project-owned CI jobs and run the existing disposable PostgreSQL test runner
directly without `devenv` or OpenBao. The remaining verification limits are
listed below rather than treated as completed.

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
- The integration entry point uses `DATABASE_URL_TEST` or starts its own
  temporary PostgreSQL instance. Before PR #111, the workflow set the older
  `CALENDAR_TEST_DATABASE_URL`, but the discovered `test/integration/` tests
  use `DATABASE_URL_TEST`; the old variable also remains in legacy files under
  `test/` that the documented integration command does not discover.
- CI integration tests use test defaults in `test/setup.ts` for auth and mock
  external auth/directory boundaries. The Forgejo run passed without OpenBao
  or `devenv` for the current suite.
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

**Original implementation and verification sequence:**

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

1. Verify both jobs on the final PR commit. Controlled failing unit and
   integration checks on an appropriate disposable PR and required
   branch-protection status inspection remain follow-up checks.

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

**Acceptance and limits:** relevant local suites and both CI jobs passed on the
merged PR commit, and job logs show both suites and their results. Intentional
failures were detected locally; Forgejo failure propagation and authenticated
branch-protection settings have not yet been verified.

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
- [Forgejo run #228](https://git.cmu.dev/ScottyLabs/study/actions/runs/228)
  passed on the PR commit: 22 unit files / 109 tests, then 5 integration files /
  7 tests. The logs show PostgreSQL startup, all eight migrations, and the
  socket-isolation test passing. Prisma emitted OpenSSL-detection warnings.
- **Still pending:** intentional-failure checks on Forgejo, including job
  dependency/skip behavior, and authenticated branch-protection inspection.
  The Forgejo `npm ci` reported 47 dependency audit findings (22 moderate,
  20 high, 5 critical); assess them separately rather than treating the counts
  as a proven production impact.

## Workstream 2: find the Kennel compatibility change

**Status:** research underway on `research-kennel-migration`, based on the
committed Zod and Next branches; the implementation design is pending the lead's
choices below. The platform endpoint confirms that `main` has a pending deploy
and production is still on the previous commit. The source and local evaluation
point to a missing deployment manifest; the actual deployed platform revision
and the full end-to-end fix remain to be confirmed.

### Current research: December 23, 2026

Reexamined the complete Study branch and the public Kennel source, whose `main`
was `8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa` when cloned. This is a
research snapshot, not a proposed pin or evidence of the version deployed on
the server. Six commits follow the previously inspected `62d5035`; notably,
[`412042b`](https://git.cmu.dev/ScottyLabs/kennel/commit/412042b2b0d4db66503897ca8329b0d080272f78)
fixes a path passed to the Node hooks dependency builder. Reevaluate candidates
against an explicitly reviewed revision; the earlier prototype predates that
fix.

| Area | Findings and investigation still required |
| --- | --- |
| Package and Node | Kennel's [Node module](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/nix/flake-module/per-system/node/default.nix) installs with Node 24 and pnpm 12, and its conventions prohibit npm's lock when that module is enabled. The [shared pnpm build helper](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/nix/lib/build-pnpm-package/default.nix) copies one build output directory; it does not itself reproduce Study's standalone server, static/public files, Prisma migration closure and startup wrapper. Determine whether a maintainable extension or another packaging approach provides those pieces. The hooks dependency builder filters its source to package and lock configuration files; investigate whether hooks need a generated Prisma client. |
| pnpm prototype | In a throwaway archive of `9f381f3`, `pnpm import` succeeded using Kennel's Node 24 and pnpm 12.9.0. The direct dependency versions listed by pnpm match the npm lock; transitive graph parity is unverified. A frozen install generated Prisma Client but exited `ERR_PNPM_IGNORED_BUILDS`, listing `@prisma/client`, `@prisma/engines`, `prisma`, `core-js`, `protobufjs`, and `unrs-resolver`. In that same installation, temporarily disabling strict build-script enforcement without approving those scripts allowed the command to complete, and the existing unit suite passed (141 tests, 27 files). This is diagnostic only, not a clean install or an approved build-script policy. Review each script and test a clean installation with explicit allow/deny choices; do not blindly approve all scripts. This was macOS ARM and did not establish integration-test parity, a Linux build, or a deployment. The prototype does not change the project lock. |
| Database continuity | Kennel's [PostgreSQL provider](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/crates/kennel-provision/src/postgres.rs) derives `kennel_<project>_<branch>` database names, reuses an existing matching database, and provides a socket URL and `PGUSER`. This does **not** establish that the currently running deployment uses the same database, permissions, cluster or server revision. Study's startup wrapper applies Prisma migrations before serving, and rewrites socket URLs to include a user. Verify data identity, permissions, backup/restore and migrations before any production rollout; do not assume redeploying an old package reverses schema changes. The provider can drop databases on teardown or reconciliation; [preview documentation](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/previews.md) explicitly says PR resources are removed when closed and eventually after inactivity. Never use a preview database for irreplaceable data. |
| Local services | The inspected module uses PostgreSQL 19 and a version-specific local state directory, and Ricochet listens on `127.0.0.1:8090`; `nix develop` and Pitchfork replace the old developer workflow. Test migration or deliberate recreation of existing local data, socket URL handling, Prisma generation/migrations, secrets resolution, processes and developer onboarding. A fresh local cluster does not prove existing data moved. |
| Public and secret configuration | `src/env.js` derives service URLs from `APP_URL`, reads Keycloak and relay values from secrets, and has Calendar credential dependencies. The Next build also inlines `NEXT_PUBLIC_*` values; the current Nix build provides fixed public PostHog and Calendar values. [Kennel's guide](https://docs.kennel.scottylabs.org/guides/deploying/) describes a separate runtime public configuration mechanism, but switching to it would change application behavior and needs a lead decision. First document which current values must vary by environment and test actual preview authentication and Calendar routing; do not put secrets in Nix inputs or public configuration. |
| Checks and previews | The [shared CI guide](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/ci.md) describes nixbot sandboxed hooks and a separate network workflow. The Node module enables additional typecheck, lint/format and Vitest hooks, so evaluate their real results and overlap with the lead's deferred lint cleanup and existing CI. The preview guide says sticky comments require an operator-configured Forgejo token; a missing comment alone does not prove no deployment. Confirm actual status and URL when sign-in returns. |

**Next research steps:** (1) build isolated npm and pnpm candidates against a
reviewed Kennel revision using tracked files only and dummy build values;
(2) compare locked package versions, reviewed lifecycle scripts, shell/hooks,
Node compatibility, complete local tests, and the built standalone package and
migration wrapper; (3) run actual Linux builds and isolated PostgreSQL startup
and migrations where a Linux builder is available; (4) inspect the generated
manifest and tests for service name, domain, secrets, database and readiness;
(5) present the package, pin, hooks/CI and rollout trade-offs to the lead before
implementation. Record unavailable systems and any untested assumptions. A real
Forgejo preview, production identity inspection, and authenticated Keycloak and
Calendar flows remain blocked until access returns; platform-team-only facts
remain unavailable during the current window.

**Prototype research in progress:** use separate tracked-file-only temporary
copies, with no real secrets, using Kennel snapshot `8c30612` as a comparison
baseline rather than an approved pin. Inspect pnpm lifecycle scripts and test
its hook/dependency builder; compare an npm service declaration using the
existing package. Record real build, test and platform limitations separately
from evaluation, and do not adopt either approach without the lead's choice.

**Lead direction:** pnpm appears preferable for long-term consistency with
ScottyLabs, unless current platform documentation explicitly supports npm.
The lead subsequently approved a combined pnpm/Kennel PR; complete the
remaining technical investigation and decisions described in workstream 3.

### Prototype comparison: December 23 continuation

The experiments below used separate temporary tracked-file archives of Zod
commit `9f381f3` on Apple Silicon macOS. Both used Node 24 and PostgreSQL 19
for local application tests; the Linux service package still selects Node 22.
The added Kennel flake was a research configuration pinned to `8c30612`, not
the implementation or a tested deployment. Its Darwin service was a dummy
package, since the existing deployment package supports Linux only.

| Question | npm candidate | pnpm candidate |
| --- | --- | --- |
| Installation and tests | `npm ci --strict-peer-deps` succeeded, and `npm run test:all` passed 141 unit and seven integration tests against a disposable PostgreSQL 19 database. The tests used a separately invoked Nix shell, not `nix develop`. Node 24's npm reported dependency lifecycle-script warnings. | A fresh frozen offline install succeeded with an **experimental temporary deny policy** for the six scripts listed above; the project's own `prisma generate` postinstall still ran. After temporary test-runner changes, `pnpm run test:all` passed the same 141 unit and seven integration tests. This does not approve that policy or prove all features and platforms work without those dependency scripts. |
| Dependency graph | Original npm lock retained. | All direct versions match. Comparing distinct name/version pairs in the original npm lock with the imported pnpm project's lock found three npm-only dev dependency versions: `brace-expansion@1.1.12`, `minimatch@3.1.2`, and `semver@6.3.1`. Newer versions of those packages already appear elsewhere in the npm lock and are in the pnpm lock; pnpm's import did not preserve every old transitive version. Pair comparisons do not prove dependency-edge or peer-resolution equivalence. |
| Test infrastructure | Existing commands and Prisma lockfile guard ran unchanged. | Removing `package-lock.json` made the integration runner fail immediately because it reads the locked Prisma engine version from that file. A temporary adaptation used the installed Prisma CLI's `@prisma/engines-version` and pnpm commands; tests passed and an intentionally wrong engine commit was rejected before database startup. A production solution still needs review of package-manager commands, guard semantics and CI. |
| Deployment and startup | The integrated x86-64 Linux manifest **evaluated** using Kennel's nixpkgs and the existing npm package. The generated JSON derivation specifies `web`, `cmustudy.com`, PostgreSQL, `pg_uuidv7`, enabled previews and the `study` executable. Its service and manifest were not built. The Linux build dry-run planned nine derivations, but this Mac has no configured Linux builder and Docker's daemon was unavailable. The Darwin dev-shell derivation evaluated; no shell-entry, hooks or local-services parity is established. | A local Next production build succeeded with dummy environment values. Copying its standalone server, static files and public directory to a separate temporary directory produced HTTP 200 for health and homepage. This did not test authentication, Calendar, migrations or Nix/Linux. The existing migration packaging command copies `node_modules/prisma` and `node_modules/@prisma`; in the pnpm installation these are symlinks into `.pnpm`, and copying just those paths left the CLI target missing. A pnpm Nix package needs a tested, complete migration closure and native binaries, not that unchanged copy command. |
| Kennel hooks | `scottylabs.node` remained disabled because it requires pnpm. An actual npm-based shell and its lint, formatting, typecheck and test integration still need design and verification. | The Linux `hooks` derivation evaluated. To exercise the same Node dependency-builder helper locally, an Apple Silicon derivation was built, but it failed before installation completed: its local registry proxy produced a TLS `UnknownIssuer`/connection failure. This is an observed local build problem, not proof that Linux nixbot has the same failure. **Correction:** the previous filtered-file test failed on the missing schema because it ran lifecycle scripts, but Kennel's `iplConfigHook` actually passes `--ignore-scripts`. That test did not reproduce the hook and does not establish a hook failure. Verify instead whether hooks need Prisma client generation after copying dependencies. No complete hook check was run. |

The script-deny experiment is intentionally conservative and temporary. The
installed package metadata identifies Prisma client and engine postinstalls,
Prisma's preinstall, a core-js message, a protobufjs compatibility warning and
an unrs-resolver native-binding check. Their full operational necessity,
especially for Linux and clean-room builds, is not established. Evaluate a
scoped, explicit policy rather than adopting the experiment as a project rule.

**Remaining comparison work:** resolve the pnpm helper's local proxy trust
failure without weakening verification; test a reviewed hook setup that has
access to the schema and a generated client; build and run the full npm and
pnpm Linux service closures and migrations on a Linux builder; test `nix develop`, Pitchfork and hooks on supported systems; compare the actual CI
checks, lock graphs and failure policies. The two approaches are not yet
equally complete, and neither is ready for a final recommendation based solely
on these prototypes.

### pnpm platform research: December 24

**Documentation:** A search of Kennel's deployment, local development and build
helper documentation and the corresponding platform source found a documented
Node/pnpm module and `buildPnpmPackage`; it did not find a current documented
first-class npm module or npm build helper. References to npm in the guide
describe npm packages used by Deno, not an npm CLI integration. The existing
Study and Cal project READMEs mention npm with older `devenv` configurations;
they are project instructions, not proof of support in the current Kennel Node
module. The manifest can still point at another Nix package, so absence of a
documented npm module does not prove npm deployments are forbidden. See
[Kennel's deployment guide](https://docs.kennel.scottylabs.org/guides/deploying/)
and [Node module source](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/nix/flake-module/per-system/node/default.nix).

**Hook reproduction:** The exact upstream `iplConfigHook` runs `pnpm install --ignore-scripts --frozen-lockfile`; a filtered package/lock-only local install
using that flag succeeded, correcting the earlier missing-schema finding. In a
tracked-source copy with those dependencies and without a generated client,
the Node module's `vitest run --passWithNoTests` command failed to import
`.prisma/client/default`. After running Prisma generation against the full
source, the same broad command still failed one legacy
`test/profile-header.test.mjs` test, and reported seven integration tests
skipped because `DATABASE_URL_TEST` was absent. That run passed 144 tests and
had one failed test across 38 files. This is a macOS local emulation, not the
actual Nix `hooks` check or a Linux CI run. The platform hook should not be
treated as equivalent to Study's explicit unit and disposable-database CI.

**Potential adaptations for the lead to review:**

1. Arrange Prisma generation after the filtered dependencies are copied into
   the full source tree, using matching offline-provided engines on Linux; also
   ensure generation occurs for the deploy build, because the helper's install
   phase skips scripts. Investigate the module's supported extension points and
   build the actual check before choosing an implementation.
1. Keep Study's separate unit and integration jobs. Decide whether to configure
   the shared Vitest hook to run the existing unit suite, or instead bring the
   legacy tests and integration setup into a genuinely equivalent shared check.
   Do not silently skip required tests, mask failures, or replace the CI jobs.
1. Review the automatically enabled oxlint, oxfmt and typechecking hooks against
   the decision to defer lint cleanup. Determine which checks are mandatory,
   their current findings, and an approved transition if they would block the
   Kennel PR. No exemptions or changes to required checks have been chosen.
1. Test a complete pnpm-based standalone service, Prisma migration closure,
   and cross-platform/native engine behavior with the platform's nixpkgs. The
   temporary flattened Prisma closure created for research has **not** been
   executed or verified; a previous attempt to test it did not run because the
   automatic approval review hit the workspace spend cap. A Linux builder is
   still needed to validate the deploy artifact.

**Assessment:** pnpm is a reasonable *leading* choice for this project's stated
goal of following the maintained ScottyLabs Node integration, and no current
first-class npm integration was found. The migration remains conditional on
working through the above findings and proving the build and checks; the
available evidence does not yet show pnpm is the best end-to-end solution or
that it can be deployed safely. Package-manager implementation, hook behavior,
and rollout choices remain with the lead.

**Lead decision, December 24:** combine the Kennel and pnpm
changes in one focused platform PR, with small, reviewable commits for lock and
command conversion, Prisma packaging, and Kennel configuration/checks. Study's
current deployment derivation consumes `package-lock.json`, while Kennel's
Node module requires pnpm and prohibits that lock; its existing CI and
integration guard also reference npm. A standalone pnpm PR would therefore
need an independently tested intermediate build/lock strategy to keep CI and
packaging coherent. This approves the combined PR direction; remaining hook,
CI, lifecycle-script, database and rollout decisions are in workstream 3.

The file-by-file design, remaining choices and verification gates for the
combined candidate are in workstream 3. Preserve the Next -> Zod -> platform
branch and merge order, and separately verify production database identity and
rollback before deploying.

### Research results: December 21, 2026

| Question | Evidence and conclusion |
| --- | --- |
| Did PR #111 reach production? | Kennel's read-only [main branch record](https://kennel.scottylabs.org/projects/study/branches/main) reported request `a9c72c0d10d809214d08f97d8983ff69d34b7bb7` as `pending`, while the healthy `web` deployment was still commit `2eef5b0d8a771248240da9db5bbff3897d5399c3`. `/api/health` returned `{"status":"ok"}`. Health proves the existing service responds, not that the new commit is running. These are time-specific observations; recheck before rollout. |
| Why no preview? | PR #111 had no `kennel/deploy` status or preview comment, and nixbot reported `0 attributes built`. Current Kennel source accepts a nixbot artifact named `checks.<architecture>-linux.kennel`; its flake module creates that manifest check. Study's current flake exports only `packages`, not `checks` or `services`. This is strong evidence of a contract mismatch, not a direct observation of the private server logs. An older main commit also reported `0 attributes built` but had a separate healthy Kennel deployment, so that count alone does not establish the cause. |
| What changed in Kennel? | [Kennel commit `4b3fec8`](https://git.cmu.dev/ScottyLabs/kennel/commit/4b3fec8a98056787437f0f3fc9f29e0e5271a717) replaced the `devenvModules` interface and changed deployment to consume nixbot artifacts. Current source records deployment requests separately and waits for the manifest artifact before reconciliation. This explains how a healthy older production instance can coexist with a pending newer request. The actual revision deployed by DevOps has not been independently identified. |
| Is #103 a proven end-to-end solution? | Its commit previously received a healthy `kennel/deploy` status and a preview comment, unlike #111. The PR discussion reports broken sign-in. A later Kennel query returned a historical deployed request with no current deployment entries, so it is not evidence of a currently usable preview. |
| Are Deno or pnpm mandatory? | Not for the tested manifest evaluation. An isolated flake prototype using Kennel source revision `62d5035a803cb35aace9ee2f03d91d9b5dc6cd6e` set `services.web.package` to current Study's existing npm-built package. The service derivation path exactly matched the baseline `buildNpmPackage` derivation; the `checks.x86_64-linux.kennel` manifest derivation evaluated and its generated JSON derivation references that same package. A Linux build dry-run also evaluated. No application package or manifest was actually built or deployed in this experiment. This is feasibility evidence, not a finished implementation. |
| What else did the prototype require? | Current Kennel's enforced conventions rejected the first prototype until it enabled Ricochet for OIDC, declared the current ScottyLabs cache and key, and included `.forgejo/workflows/ci.yml`. After those were supplied in the temporary prototype, manifest evaluation passed. The source convention checks that the CI file exists; the [Kennel CI guide](https://git.cmu.dev/ScottyLabs/kennel/src/branch/main/sites/docs/src/guides/ci.md) separately says governance requires the shared workflow's statuses. The prototype's temporary file was not executed, and existence alone does not prove compliance or passing checks. |

The prototype kept Study's existing nixpkgs pin for its package and used
Kennel's nixpkgs for the module, producing two Nix input sets. The current
Kennel module asserts that its own `nixpkgs` follows Kennel's input; using a
separately pinned package was sufficient for evaluation. Whether to keep two
pins or migrate the package to Kennel's nixpkgs is a design decision.

For reference, the temporary fixture's essential declaration was:

```nix
scottylabs.project.name = "study";
scottylabs.postgres.enable = true;
scottylabs.ricochet = { enable = true; appUrl = "http://localhost:3000"; };
services.web = {
  package = inputs.study.packages.${system}.default;
  customDomain = "cmustudy.com";
};
```

Here `inputs.study` was the isolated, unchanged Study flake. This is an
experiment, not a recommendation to make the repository depend on itself as an
input; the integrated design still needs to be worked out.

The prototype's module root was a small temporary fixture with the project
secrets specification and a placeholder CI file; Study's actual source was a
separate flake input. Therefore the conventions and hooks were **not** checked
against the complete Study repository, and the placeholder was never run. The
module exposed `devShell`, `hooks`, and `kennel` checks, and all three
derivations evaluated, but none was built or run. Neither the fixture's shell
nor its placeholder CI is a proposed replacement. A real single-repository
implementation, complete convention and hook checks, Linux build, manifest
contents, secrets/resource provisioning, database behavior, preview sign-in,
and production rollout have not yet been verified.

### Earlier design choices and investigation

These historical alternatives explain the research. The lead has since chosen
the combined pnpm/Kennel direction and the Nix/Pitchfork workflow; current
implementation decisions and questions are collected in workstream 3.

1. **Packaging and dependency pins:** (A) preserve the existing npm package,
   Prisma engine, wrapper, and its nixpkgs pin alongside a separately pinned
   Kennel module; (B) rebuild the npm package against Kennel's nixpkgs; or
   (C) evaluate Kennel's Node/pnpm integration and helper for a coherent
   platform-aligned setup. Options B and C need full package and engine
   verification. The temporary prototype tested A only for evaluation; see the
   long-term comparison above before choosing.
1. **Local development:** (A) keep the current `devenv` workflow on its old
   locked input while changing deployment outputs; (B) adopt Kennel's
   `nix develop`/Pitchfork workflow; or (C) support both temporarily. Confirm
   that the selected path works for the team's actual operating systems.
1. **Shared network checks:** current Kennel convention requires a `ci.yml`
   file and its documentation describes governance-required shared check
   statuses. The lead chose to retain Study's own unit and integration jobs;
   this need not be reversed. Should we (A) add the genuine Kennel shared
   network checks *alongside* the existing tests, after reviewing and pinning
   their implementation and verifying behavior; or (B) first ask DevOps
   whether an alternative compatible with the project's CI policy is supported?
   Do not satisfy the file-existence check with a dummy workflow or silently
   replace the existing tests. Actual branch-protection enforcement is unknown.
1. **Platforms:** the lead accepts Windows via WSL2 and wants the ScottyLabs
   standard development path. Apple Silicon macOS and Linux remain required;
   Intel Mac support needs further investigation if a contributor needs it.
   Deployment architectures still need confirmation. The evaluation above
   covered `x86_64-linux` derivations on a Mac, not actual Linux execution.
1. **Rollout:** choose required preview acceptance and production rollback
   criteria after reviewing database/resource and secret compatibility. A
   preview deployment is required to verify auth and runtime behavior; a green
   manifest evaluation is not sufficient.

### Remaining investigation

Confirm the deployed Kennel revision, manifest schema, required CI/status
policy, and database continuity with the platform owners or deployment records.
Evaluate and build a lead-approved candidate on Linux; inspect its manifest and
exercise the unchanged app package, migrations, secrets, and health endpoint.
Then test a real PR preview, including login and relevant Calendar flows, before
considering production deployment. Do not merge #103's auth or database rewrite
as part of this work.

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
1. In isolated local experiments, evaluate complete npm and pnpm candidate
   configurations. Check whether `services.<system>.web.package` and the
   deployment manifest are produced as required, how Prisma and Next packaging
   behave, and which Kennel modules/conventions are mandatory versus optional.
   Do not deploy or update project configuration as part of these experiments.
1. Prepare an evidence table: observed failure; old and new contracts; viable
   long-term candidates; behavior preserved; local/preview test; unresolved questions.
   Record unresolved questions about the deployed revision, deadline, migration
   path or support; request platform-owner clarification after the lead's
   two-week no-contact window if it is still needed.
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

**Lead direction:** pursue option B with WSL2 for Windows, subject to validating
Study's complete workflow. Investigate Intel Mac support separately if needed.
This does not select Deno, pnpm, or any of #103's application changes.

### Supported operating systems

**Current `main`:** the deployment flake explicitly defines packages for
`x86_64-linux` and `aarch64-linux`. That does not by itself prove whether the
separate `devenv` development shell works on a Mac. **#103:** adds
`aarch64-darwin` to its flake systems and a macOS ARM Prisma engine, while its
service package metadata remains Linux-oriented. It does not add Intel macOS.

Supporting a system means maintaining the relevant shell, package/engine,
dependency and tests for it; it is not just adding a platform string. Linux
build targets and contributors' development machines are separate decisions.

**Lead decision, December 22:** pursue ScottyLabs' standard Nix-based workflow
and support Windows development via WSL2 instead of requiring a separate native
Windows workflow. Apple Silicon macOS and Linux remain required. The lead does
not believe current team members have Intel Macs; verify the team inventory and
investigate a supported path if needed rather than asserting Intel Mac support.
Confirm minimum OS versions and Linux/Windows CPU architectures rather than
implying every possible distribution or architecture is verified. Deployment
architectures remain a separate open question.

**PR #103 evidence:** its README documents only Lix, `nix develop`, Pitchfork,
and shell-provided commands; its flake lists `x86_64-linux`, `aarch64-linux`,
and `aarch64-darwin`, with no Intel Mac or Windows output. Its test tasks use
Bash, and no native Windows setup is documented. Deno and Node can exist outside
Nix, so this establishes the documented and configured workflow, not that
independent non-Nix development is technically impossible.

**ScottyLabs documentation:** Kennel's [deployment guide](https://docs.kennel.scottylabs.org/guides/deploying/)
uses a Nix flake and shared module; its [local development guide](https://git.cmu.dev/ScottyLabs/kennel/src/commit/62d5035a803cb35aace9ee2f03d91d9b5dc6cd6e/sites/docs/src/guides/local-development.md)
uses Lix, `nix develop`, OpenBao/secretspec and Pitchfork, and lists Linux on
x86-64 and ARM and Apple Silicon macOS as cached shell platforms. It mentions
`devenv shell` for projects that have not yet migrated. It does not establish an
organization-wide ban on native Windows or document a native Windows shell.
The [Nix installation guide](https://nix.dev/install-nix) uses WSL2 for Windows.
A previously cited ScottyLabs manual-installation link now redirects to an
unrelated wiki and is no longer usable evidence of supported methods. The
inspected documentation does not establish a universal native/manual ban. The guide's
cached platforms do not include Intel macOS; Intel compatibility needs its own
platform-owner confirmation and practical test.

The [Nix installation guide](https://nix.dev/install-nix) directs Windows users
to WSL2 and notes that Intel Macs are not supported by Nix 2.36 and Nixpkgs
26.11. Check the actual proposed versions and continued support rather than
assuming the latest Kennel-pinned Nix environment supports every developer.
Kennel can still use Nix for Linux deployments; local development need not use
the same provisioning mechanism to deliver equivalent project functionality.

**Research and acceptance plan; implementation choices pending:**

1. Validate the standard Nix/Pitchfork path, including WSL2 on Windows. Assess
   version pinning, process management, secrets, authentication, database setup,
   and maintenance cost; present remaining design choices to the lead.
1. Audit commands and scripts for POSIX assumptions. In particular,
   `test/run-postgres-integration.sh` uses Bash, `/tmp`, Unix sockets and
   PostgreSQL CLI tools; verify this runner in WSL2 and preserve the CI
   guarantees of PR #111.
1. Verify clean checkout, dependency installation and Prisma client generation,
   environment setup, local server and login, database migrations, unit and
   integration tests, and a production build on each supported environment.
   Check native binaries, paths, shell quoting, line endings, ports and service
   teardown. Define the same observable outcomes even if setup commands differ.
1. Add an agreed automated cross-platform test matrix where practical and
   document real-host/manual checks and ownership for gaps. Do not claim a
   platform is verified based only on cross-compilation or documentation.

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

**Historical choices:** the lead has chosen pnpm and to keep Prisma; workstream
3 D3 covers the remaining engine and packaging choice. Check the actual resolved
Prisma versions rather than relying on the semver range in `package.json`.

## Workstream 3: Kennel implementation and verification

**Latest lead direction:** commit the current Kennel work as an in-progress
checkpoint despite the pending release-age wait. Finish implementation and
verification, then review the remaining security findings separately before
merging. The checkpoint is not a claim that the pnpm lock, Linux package,
Forgejo, preview, or production rollout has passed. Preserve the previously chosen PostHog release-age policy; the
actual pnpm lock must match the merged manifest and pass a normal frozen
install before calling this migration complete. The lead approved
`minimumReleaseAgeStrict: true` after a disposable test showed default pnpm
could add release-age exceptions automatically; strict mode rejects the too-new
versions instead. A failed pnpm automatic install can still leave a warning
and allow a command to run using existing dependencies, so successful frozen
installation remains a separate gate. The previously generated
pnpm research lock resolves PostCSS 8.5.28 while main's npm lock resolves
8.5.35; this is a dev dependency difference, not an observed failure. Compare
the final resolved graph and scan it after a policy-compliant refresh. The current lock still reflects
older packages. The recorded release-age wait has not yet elapsed, so continue
independent verification and do not add exceptions or claim a final clean
install until it does. Actual Forgejo/preview and production rollout checks
remain separate from a local commit.

**December 29 preliminary verification:** evaluated the actual sanitized source
flake's dev shells for aarch64-darwin, aarch64-linux and x86_64-linux, plus
x86_64-linux Kennel and hooks derivations. Evaluation is not a build. A clean
source copy using a copied, already installed npm dependency tree from main,
Node 24, pnpm's automatic dependency verification disabled **only in that
temporary copy**, and placeholder settings passed 165 unit tests, seven
integration tests and all migrations, route type generation, TypeScript and a
production build. The same build placed in a read-only package tree returned
homepage and health 200, unauthenticated Calendar 401, and image 200 with MISS
then HIT; the wrapper removed its temporary runtime. This macOS research does
not verify the final pnpm dependency graph, normal strict policy, Linux Nix
package, systemd, Forgejo, or a real signed-in flow. An earlier preliminary
attempt symlinked an external node_modules; pnpm attempted an automatic install
in that disposable copy, added temporary age exclusions there, and the Next
build failed because its node_modules was outside the workspace. That attempt
is invalid evidence; no exclusions were added to the project. The final lock,
normal frozen install and all final checks must still run after the waiting
period. The stale unused Calendar test helper's error message was corrected to
avoid directing developers to run against their development database. Direct
local runs of deadnix, statix, shellcheck, taplo, block-ai-slop and gitleaks
passed on the relevant source or sanitized staged snapshot; these do not replace
the generated nixbot hooks check. The Linux x86-64 image/Sharp SIGSEGV observed
under emulation remains unresolved, and actual preview, production database
identity, restore/rollback and Forgejo checks remain separate verification gates.

**Status: implementation started for the lead-approved combined Kennel/pnpm
PR.** Research and
plan changes are on `research-kennel-migration`, stacked on `upgrade-zod-4`
(`9f381f3`), which is stacked on `upgrade-next-16` (`519b8ce`). Use this branch
for the combined work unless the lead chooses otherwise. The PR boundary,
pnpm direction, keeping Prisma, existing project CI, and Nix/Pitchfork with
WSL2 for Windows are approved. The recorded decisions below guide implementation;
unresolved package-level script approvals, packaging details, cache behavior and
hook exceptions remain with the lead.
Recommendations are not selections; fill in each `Lead choice` or answer in
chat. Investigate questions without choosing a design on the lead's behalf.

### Platform guidance and constraints

- [Deploying a Project](https://docs.kennel.scottylabs.org/guides/deploying/):
  import Kennel's flake-parts module; follow its nixpkgs and flake-parts inputs;
  configure the ScottyLabs cache; declare a service and use the shared Node
  module and pnpm helper where applicable. Kennel injects `PORT`, `APP_URL`,
  secrets, and database variables; the service must answer `/api/health`.
- [Local Development](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/local-development.md):
  use `nix develop`, `pitchfork start --local`, PostgreSQL and Ricochet; define
  project-specific commands under `scottylabs.shell.scripts`. Shell entry
  attempts to resolve the dev secrets and installs hooks.
- [CI](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/ci.md):
  nixbot builds flake checks; the documented Forgejo shared workflow runs
  network checks separately. Preserve Study's explicit unit and disposable-DB
  integration jobs; shared Vitest's default command is not equivalent.
- [Secrets](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/secrets.md)
  and [Previews](https://docs.kennel.scottylabs.org/guides/previews/): use
  the existing project and profiles, keep secret values out of Git and the Nix
  store, and treat preview databases as disposable. The guides are public;
  their published content and the inspected source are not proof of the exact
  revision running in production. Recheck documentation and lock before PR.

### Decisions for the lead

**D1 - Node, pnpm and Kennel pinning.** The inspected Kennel Node helper
selects Node 24 and pnpm 12; Study's current CI and service package use Node
22\. Propose one reviewed Kennel revision in `flake.lock`, with nixpkgs and
flake-parts following Kennel; pin the toolchain consistently across shell, CI
and runtime if tests pass. This is platform alignment, not an already-proven
upgrade or a claim that `@main` is reproducible.

- A. **Recommended:** use the Kennel-provided Node/pnpm versions consistently,
  after compatibility testing; record exact resolved versions and pin policy.
- B. Keep Node 22 where needed, with a documented compatibility reason and
  explicit exit plan; verify any mixed-version build and runtime.

**Lead choice:** A

**D2 - Dependency lifecycle scripts.** The prototype installed successfully
with six dependency scripts denied, but that does not prove the policy works
for every platform or feature. The project also runs its own `prisma generate`
postinstall. Inspect each script, including native bindings, and test the
resulting clean installations and offline builds before selecting a policy.

- A. **Recommended:** use an explicit per-package allow/deny policy, approve
  only scripts demonstrated necessary and document why; run Prisma generation
  explicitly where Nix's script-disabled install requires it.
- B. Another policy chosen by the lead after the script review.

**Lead choice:** A - review each dependency lifecycle script and explicitly
allow or deny it. The lead provisionally chose to deny the six currently
identified scripts, subject to remaining platform and Nix tests; Study's own
Prisma generation remains enabled. Revisit individual choices with the lead if
verification shows a script is needed or a new script appears.

**Script review in progress:** The current pnpm experiment reports six scripts.
`@prisma/client` initializes a stub and can trigger client generation;
`@prisma/engines` downloads the query/schema engines; `prisma` checks the Node
version; `core-js` prints a support message; `protobufjs` checks dependent
version conventions; and `unrs-resolver` checks for its native binding and can
attempt a fallback install/download if it is missing. Prisma engine acquisition
and native bindings need particular attention on a clean machine and offline
Nix build. A disposable Linux ARM64 install succeeded with all six denied and
the project's own `prisma generate` enabled; the lead provisionally approved
this policy, subject to x86-64 Linux, other systems and Nix verification.
`fsevents` is a macOS optional package for which npm's
earlier install reported a script; inspect actual pnpm behavior on macOS too.

**D3 - Service package and Prisma engines.** `buildPnpmPackage` is documented
for copying one build-output directory; Study also needs a runnable standalone
server, static files, Prisma CLI/migrations, pinned matching native engines and
a startup wrapper. pnpm symlinks make the old npm copy commands insufficient.

- A. **Recommended investigation:** extend the shared helper using a supported
  customization if possible, with explicit generated client and complete
  migration closure; retain matching existing Prisma 5 engines unless tests
  establish an equally compatible platform-provided package.
- B. Use a project-owned Nix derivation built on the shared pnpm dependency
  infrastructure if the helper cannot express the complete service cleanly;
  document ownership and why the shared helper alone is insufficient.

**Lead choice:** A, confirmed after review of the prototype: proceed with the
shared pnpm helper approach, while correcting the identified dependency, cache,
and CI gaps. The prototype is not approved as an unchanged final patch; review
remaining design decisions separately.
Begin replacing the app flake with this approach and its reviewed Kennel lock.
Keep cache and hook enforcement decisions open, and treat the branch as
incomplete until the Nix build, deployment-like runtime and hooks are verified.
Validate the installed Prisma engine commit and the copied CLI dependency set
at build time, so dependency updates fail visibly instead of silently omitting
runtime files. Retain the existing `AGENTS.md` exclusion and approved unit-hook
scope. Remove the npm lock when the pnpm-based flake replaces the npm build.
Preserve the existing `migration`, `migrate`, and `studio` developer commands
through Kennel's documented shell scripts, and preserve the local Unix-socket
Prisma URL role adjustment after Kennel sets its PostgreSQL URL. Ignore the new
`.scottylabs/` development state directory; verify actual shell entry and data
migration before removing the old devenv files.

**Concrete prototype to review:** starting from the shared
`helpers.buildPnpmPackage`, an `overrideAttrs` adds the existing matching
Prisma engine derivation and OpenSSL, explicitly runs `pnpm exec prisma generate` before the Next build, and replaces the default output-copy phase. It
copies the standalone Next server, static/public files, Prisma schema and
migrations, and the Prisma CLI plus the five currently resolved
`@prisma/engines`, `engines-version`, `debug`, `fetch-engine`, and
`get-platform` packages into the runtime closure. It runs `autoPatchelf` again
on the copied server so Sharp's library paths refer to the output instead of
the deleted build directory, then wraps startup to migrate and launch Next. The
complete difference from the then-current `flake.nix` was captured in a
research diff. The lead chose to remove that obsolete prototype from the PR;
it was a snapshot of an experiment, not the final implementation. A Linux
x86-64 container build and basic
database/startup checks succeeded with the sandbox limitations described below;
the image-cache crash and actual nixbot verification remain open. The explicit
Prisma dependency list must be checked against the installed CLI on updates;
consider a more maintainable closure strategy before adopting the exact code.
A local inspection of the installed Prisma 5.16.1 manifests confirms that its
CLI directly depends on `@prisma/engines`, which directly declares those four
other packages. This supports the prototype's list for this installation, but
is not proof that a future version has the same closure; validate it in the
packaging build instead of silently relying on a hard-coded list. Recursively
inspecting the currently installed package manifests confirms the five-package
list covers their declared runtime dependency graph; it does not prove dynamic
loads or future package versions are covered.

**Engine guard gap:** `test/run-postgres-integration.sh` compares the installed
CLI's engine commit only when `STUDYSTARTER_PRISMA_ENGINE_COMMIT` is set, but
the current project workflow and prototype do not set it. The existing guard
was already conditional before this migration; the new mismatch unit test
proves only the conditional check, not that normal CI activates it. Arrange for
the Nix CI path and package build to obtain the engine commit from the same Nix
derivation and compare it with the installed Prisma CLI automatically; keep
non-Nix local runs usable. In the existing integration job, obtain the commit
from the engine derivation's `version` attribute and pass it to the test runner;
the package build must make the same comparison. Verify both a matching value
and a deliberately mismatched one, and do not claim the real CI check works
until it runs. The integration job now reads the engine derivation's `version`
and passes it into the guard; an offline evaluation of the current derivation
returned the expected commit. The new flake build also compares that commit and
the CLI's recursively declared runtime package set before generating Prisma.
The extracted build guard accepted the matching local graph and rejected a
mismatched commit; the test-runner unit suite passed (3 tests). This does not
prove the job or package build works on Forgejo.

**Implementation progress:** `flake.nix` and `flake.lock` now contain an
initial Kennel/pnpm service implementation using the reviewed helper approach;
the npm lock has been removed. The flake parses, and an isolated nonsecret
copy evaluated the macOS ARM dev-shell and Linux x86-64 Kennel check offline.
Evaluation is not a build or a shell/preview test. The existing developer
commands and local Prisma socket URL adjustment have been carried over to the
Kennel shell configuration, and `.scottylabs/` is ignored; the revised macOS
shell evaluated offline but has not been entered or tested with local services.
The old devenv configuration remains until parity is verified. The prototype
snapshot is historical and differs from the actual implementation. Cache
behavior remains unresolved; the revised hooks check has evaluated but has not
been built or run. Do not merge or deploy this branch in its current state.

**D4 - Shared Vitest hook and project tests.** Kennel's default hook discovers
legacy tests and skips DB tests without `DATABASE_URL_TEST`. Study's CI has
separate unit and integration jobs, which the lead has chosen to retain.
If the same unit suite runs in both the hook and Forgejo job, a PR may run it
twice: nixbot builds the hook check and Forgejo runs the project job. Nix may
reuse a cached check when its inputs are unchanged. The documentation describes
a nixbot build farm and a Forgejo `native` runner but does not establish whether
they use the same host or compete for the same capacity. Measure the actual
setup and timings when access returns; do not assume separate hardware.

- A. Configure the shared hook to run the existing unit suite
  after Prisma generation; keep integration as the separate required project
  job. Review how the selected module supports the override; this can duplicate
  unit work in nixbot and Forgejo.
- B. Bring the legacy tests and database setup into an equivalent shared hook,
  while retaining both existing CI jobs until the lead approves any change;
  this may duplicate both suites and increase run time.
- C. Investigate keeping the unit pre-commit hook locally while excluding that
  hook only from nixbot's hooks check, with the existing Forgejo unit and
  integration jobs still required. The inspected module has a
  `scottylabs.hooksCheck.skip` option, but its support and any policy constraints
  need verification; never silently remove tests or claim the two checks are
  equivalent. Compare status behavior and timings with A before choosing.

**Lead choice:** C - keep a local unit pre-commit hook and investigate excluding
it from nixbot's hooks check while retaining the existing Forgejo jobs. All
choices retain explicit local `pnpm run test:unit`,
`pnpm run test:integration`, and `pnpm run test:all` commands.

**December 27 lead decisions:** temporarily disable Kennel's new oxlint and
`treefmt` hooks both locally and in nixbot; retain Study's existing test jobs,
typechecking, and other hooks. `treefmt` also covers Nix, Markdown, YAML, TOML,
and comment formatting, so those formatting checks are also suspended until
the cleanup workstream restores them. Do not disable the separate `taplo-check`
validation. Temporarily use Next's `next typegen` and Study's existing
`tsc --noEmit` for typechecking. Test real hook setup and do not claim this is
identical to Kennel's `tsrs`. In the later cleanup workstream explicitly
investigate and update the TypeScript configuration for Kennel's `tsrs`, compare
the diagnostics, get lead approval for behavior-affecting changes, and restore
the supported checker once verified. Temporary hook changes must be removed.

**D5 - Platform lint/format hooks and shared CI.** Enabling the Node module
also adds oxlint, oxfmt and typechecking; the lead has deferred current lint
findings to a later PR. Kennel's guide describes a genuine shared network
workflow and governance-required statuses, but actual enforcement and any
supported exception for this repo are unconfirmed.

- A. Add the genuine documented shared workflow alongside Study's tests, and
  run the hooks to establish a baseline. If findings conflict with the deferred
  lint decision, stop and present exact failures and supported options before
  changing enforcement or fixing unrelated code.
- B. Defer adding the shared workflow or adjust hook policy only after the lead
  chooses an evidence-based alternative and its impact is understood.

**Lead choice:** A. Use the documented shared workflow reference
`ScottyLabs/kennel/.forgejo/workflows/checks.yml@main`, following ScottyLabs
practice. This refers to Kennel's `main`, not Study's: the shared workflow
checks out Study and runs Study's `nix run .#ci`. Kennel can update the shared
workflow independently of a Study commit; Study's flake lock separately pins
the Kennel Nix input and does not pin the workflow. Add the documented shared
workflow now alongside the existing test workflow. Its `.#ci` command depends
on the Kennel flake migration, so this intermediate branch is not ready to push
or expect that new workflow to pass until the flake has been updated. The
workflow YAML was parsed locally and its reference and triggers were checked;
the workflow itself has not run in Forgejo.

**Actual prototype check, December 24:** on x86-64 Linux in the temporary Nix
container, the hooks check skipped Vitest as D4 intends. `deadnix`, `gitleaks`,
`shellcheck`, `statix`, and `taplo-check` passed. `block-ai-slop` rejected the
generated `AGENTS.md` punctuation; `oxlint` reported hundreds of errors across
multiple batches; `treefmt` proposed many formatting changes and also reported
an `oxfmt` error for `pnpm-lock.yaml`; and `tsrs` rejected the existing
`tsconfig.json` `baseUrl` option (TS5102). The prototype has not established
whether other type errors remain after that diagnostic. This check was run
with relaxed nested Nix sandbox settings inside Docker, not on nixbot. The
lead's D5 instruction is to stop before changing lint enforcement or making
unrelated cleanup and present the exact results/options. The lead subsequently chose to temporarily skip the new lint and formatting
hooks and use the existing TypeScript compiler, as recorded above.

**Lead follow-up:** investigate narrow temporary exceptions and equivalent
typechecking, then present exact changes before applying them. Initial review:

- Retain the previously approved exception for the generated `AGENTS.md` in
  the new pre-commit configuration, scoped to that file rather than disabling
  the entire `block-ai-slop` hook.
- The oxlint output contained 1,835 reported errors over eight batches in this
  prototype. Examples include 457 `typescript(no-unsafe-member-access)`, 303
  `typescript(no-unsafe-call)`, 173 `landmines-testing(no-test-doubles)`, and
  98 `anti-slop(no-module-mocking)` diagnostics. These are not all formatting
  recommendations and their actual behavior implications have not been
  individually reviewed. Compare a checked-in baseline or scoped exclusions
  against a temporary hook disablement; state exactly what future code would
  and would not be checked. Do not automatically fix the findings.
- `treefmt` proposes existing-source changes and its `oxfmt` invocation reports
  an error on `pnpm-lock.yaml`. Investigate whether the generated lockfile can
  be excluded without losing useful formatting checks, and how to defer the
  existing formatting baseline without concealing new changes. Do not reformat
  existing files as part of this investigation.
- `tsrs` rejects `baseUrl` before demonstrating whether other diagnostics
  exist. In an isolated macOS copy, TypeScript 5.9's `tsc --noEmit` passed with
  and without that field, and a comparison of 2,978 distinct reported module
  and type-reference resolutions found no differences for the current graph.
  This does not establish Next build/runtime equivalence or that `tsrs` will
  pass. An alternative is a temporary hook using the project's existing
  TypeScript compiler; a clean temporary copy passed Next 16's documented
  `next typegen` followed by `tsc --noEmit` with dummy build configuration.
  That sequence avoids relying on ignored `next-env.d.ts` files from a prior
  build. Test the actual Nix hook and present the config and scope before any
  replacement or `tsconfig` behavior change.

**Further exception investigation, December 25:** the 1,835 oxlint reports
include locations in at least 89 distinct files; the location parser identified
1,828 reports, so that file count is a lower bound. The formatter reported
changes to 109 distinct files, including application code, tests, documentation,
and `pnpm-lock.yaml`. These are observations from the temporary check, not edits
to the working tree. Kennel configures oxlint to apply safe fixes by default;
any baseline or comparison must first prevent automatic changes, and then verify
that it catches new findings. `treefmt` enables more than JavaScript formatting:
skipping the entire hook would also skip the configured Nix, Markdown, YAML,
TOML and comment formatting checks. Its lockfile failure and lockfile formatting
change require checking **each** formatter that selects that file, not just
oxfmt.

Investigation options before the December 27 lead decisions (some are now
superseded; see the decision and implementation progress above):

1. Carry forward the existing single-file exception using the new module's
   `pre-commit.settings.hooks.block-ai-slop.excludes = [ "^AGENTS\\.md$" ];`.
   Other files remain covered; confirm the evaluated hook's exclusion and run it.
1. Keep the D4 setting that skips `vitest` only in the Nix hooks check, retaining
   the local hook and the separate CI unit and integration jobs.
1. For typechecking, evaluate a temporary replacement for the `tsrs` hook entry
   that runs `next typegen` followed by the project's installed `tsc --noEmit`,
   and generate Prisma's client in the isolated hooks setup if needed. Supply
   safe dummy build configuration only where required. This retains the current
   project compiler's full check, but is **not** identical to the newer `tsrs`
   compiler; test the actual Nix check and local hook before adopting it. Do not
   remove `baseUrl` solely on the strength of the resolution comparison above.
1. For lint and format, choose and test an explicit temporary policy before
   changing either hook. A per-diagnostic baseline could flag new findings in
   existing files, but requires a carefully tested comparator, stable diagnostic
   identity, and a reviewed way to update the baseline. File exclusions are
   simpler, but would also hide new problems anywhere in excluded files. Skipping
   either full hook is simpler still, but loses its checks everywhere. No
   candidate has yet been verified against the real hooks check, and the
   platform's acceptance of exceptions is unknown. The final cleanup workstream
   must remove whichever exception is chosen. Avoid treating the current errors
   as harmless formatting; the new lint rules cover behavior as well.

**December 27 implementation:** `flake.nix` now disables `oxlint` and
`treefmt` for both local hooks and the Nix hooks check, retaining the separate
TOML check and other hooks. It replaces the `tsrs` entry with `next typegen`
then `tsc --noEmit`; the Nix hooks setup supplies nonsecret dummy values for the
configuration and generates Prisma's client. An isolated macOS project copy
passed that command sequence with the same dummy environment, and the Linux
hooks derivation evaluated. The derivation has not yet been built on nixbot;
evaluation does not prove it passes or that every hook has the expected status.
The local hook depends on a configured project environment and must be tested
from the real dev shell. The existing `AGENTS.md` exclusion and D4 Vitest skip
remain configured. Remove all temporary overrides in the final cleanup.

**D6 - Local PostgreSQL state.** Kennel's current module creates a
version-specific local PostgreSQL 19 cluster under `.scottylabs`; an existing
devenv database will not automatically move. Inspect local setup without
reading or copying private data into Nix.

- A. Provide documented opt-in export/import instructions for local data and
  a clean-start path, leaving old data untouched until the developer verifies
  the new database.
- B. Document a clean local database only, after the lead confirms local data
  need not be retained.

**Lead choice:** A

**D7 - Public configuration and secrets.** Study currently builds
`NEXT_PUBLIC_*` values into its Next bundle; Kennel documents a runtime public
configuration endpoint. `src/env.js` also maps injected variables to the
existing Better Auth and Calendar contracts.

- A. Preserve current public-value behavior and authentication/Calendar
  environment contract in this PR, then move suitable public values to Kennel's
  runtime configuration in the immediately following workstream 3A PR.
- B. Adopt Kennel's runtime public configuration in this PR, after a separate
  design and tests for loading, fallbacks, exposure and behavior changes.

**Lead choice:** A - preserve behavior in the Kennel PR and create an immediate
separate follow-up PR for Kennel public configuration. Do not place secret
values in a Nix derivation or commit them; don't change Better Auth architecture
in this workstream.

**D8 - Production data and rollout.** The observed source names PostgreSQL
databases by project and branch, but the identity and access rights of today's
production database are not verified. Startup currently applies Prisma
migrations automatically; a package rollback does not undo schema changes.
In the disposable Linux prototype, `prisma migrate deploy` created a missing
database when the test role had permission; successful migration alone cannot
prove the service connected to the existing production data.

- A. **Recommended:** require evidence of database identity, tested backup and
  restore ownership, permission and migration compatibility, successful
  authenticated preview, and a lead-approved rollback plan before merge or any
  action that could deploy the new production revision.
- B. Another explicit, reviewed rollout chosen by the lead after the evidence
  is available. Record any unmet gate rather than treating an outage as consent.

**Lead choice:** A. **Who can verify backups/restore and production DB
identity when access returns?** Lead

**December 27 lead decision:** investigate a writable directory for Next's
built-in cache first. Determine Kennel's writable runtime directories, safe
per-deployment isolation, lifetime, disk usage limits, and whether other Next
cache writes need support. Prototype and test it without assuming success; if it
is unsuitable, present the evidence and alternatives before choosing another
solution. A packaged-app image request must pass before deployment.

**Why the problem surfaced now:** `main` locks Next 14.2.35 and already
packages the server in the read-only Nix store; the Next 16 upgrade changes the
image-cache implementation before this Kennel branch is applied. Next 14's
[source](https://github.com/vercel/next.js/blob/v14.2.35/packages/next/src/server/image-optimizer.ts)
treats image-cache read failures as misses and catches/logs write failures.
Next 16's [source](https://github.com/vercel/next.js/blob/v16.5.3/packages/next/src/server/image-optimizer.ts)
adds eager initialization of an image disk-cache LRU. This is a plausible
explanation of the newly observed unhandled directory error, not proof of the
precise exception path or the behavior of the currently deployed revision.
The production service's actual version, filesystem, image requests, and logs
have not been verified. Local Next development runs from a writable project
directory and is not a test of the deployed Nix layout.

**D9 - Next image cache on Kennel's read-only filesystem.** In the x86-64
prototype, first startup applied all eight migrations and `/api/health` and `/`
returned 200, but an optimized-image request caused an unhandled `EACCES` when
Next attempted to create `.next/cache` in the Nix store; the process stopped.
The lead asked to investigate a custom cache handler before choosing a solution.
The installed Next 16 documentation says the `cacheHandler` API can handle
optimized images when `images.customCacheHandler` is enabled, but it also
handles other server cache entries. A production implementation must preserve
binary/Map values, expiry and tag revalidation semantics, bound storage and
handle failures; the separate `cacheHandlers` API covers `use cache` directives.
Kennel documents a Valkey resource, but its inspected module provisions it per
service, so shared multi-instance behavior must not be assumed. An ephemeral
in-process handler or `/tmp` cache is a different persistence/coordination
choice. The simpler documented `images.maximumDiskCacheSize = 0` avoids the
disk image cache while retaining optimization, with potential repeated CPU work;
another possibility is a safely writable runtime layout for Next's built-in
cache. Compare implementations and test image responses, cache hits, expiry,
read-only behavior, failures and any route-cache effects; present the options
and trade-offs before the lead chooses. Do not deploy this prototype as-is.

| Candidate | What it provides | Costs and evidence still needed |
| --- | --- | --- |
| Next's built-in image cache disabled | Set the documented `images.maximumDiskCacheSize` to `0`; image optimization remains enabled and no custom cache implementation is introduced. | No on-disk image cache; repeat optimization may cost CPU. Confirm actual response/cache behavior and any effect on other filesystem caches in the packaged app. |
| Writable temporary directory with Next's built-in cache | Preserve Next's own image cache and eviction implementation, using a writable runtime layout rather than the Nix store. | The layout, size limits, startup cleanup, service isolation and behavior across restarts need design and tests. Next may also write other cache paths; do not assume a single symlink covers them. |
| Custom in-process handler | A bounded memory cache can avoid disk writes and retain hits within one process without provisioning another service. | Next's `cacheHandler` also handles page and data entries; correct expiry, binary/Map values, invalidation, failure behavior and memory limits become our responsibility. Cache is lost on restart and is not shared across processes. |
| Custom Valkey-backed handler | Use Kennel's documented Valkey resource for a separate cache store and consider persistence and eviction configuration. | Adds a service and a cache integration to maintain. The platform's documented per-service isolation does not prove cross-instance coordination. Test socket support, serialization, revalidation, eviction, outages, preview isolation and cleanup before committing. |

**Installed Next source review, December 25:** with no custom image handler,
`maximumDiskCacheSize: 0` makes the image cache return cache misses and skip
writes instead of initializing its disk LRU. It does not disable image
optimization or prove that other server cache paths are writable. A custom
handler receives image keys and binary image data as well as other cache entry
types; Next treats errors during image-cache reads as misses and logs image-cache
write errors. The image handler is instantiated separately from the ordinary
incremental-cache handler, so an in-process implementation must not assume the
two instances share memory. These are observations of the installed Next
version, not an end-to-end packaged test or a guarantee for future versions.
A local unit probe of the installed image-cache class confirmed that setting the
limit to zero skips disk initialization and writes and returns cache misses; it
did not exercise an optimized image request or the Nix package.

**Writable-directory investigation, December 27:** Kennel's inspected
systemd service sets `ProtectSystem=strict`, `ProtectHome=yes`, `DynamicUser`,
and `PrivateTmp=yes`; its documentation describes `/tmp` as the private writable
location. That makes a per-service temporary cache plausible, but its cleanup,
size and failure behavior need verification on the deployed platform. Next's
image cache uses `.next/cache/images`; its fetch cache also uses `.next/cache`,
while route/page cache writes may use locations under `.next/server`, including
`route-cache`. Redirecting only the image path does not establish that all
other cache writes work. In a disposable macOS unit probe, the installed Next
image-cache class returned a miss, wrote through a `.next/cache`-style symlink
to a writable directory, and returned a hit. This did not exercise image
optimization, concurrent requests, expiration, a read-only Nix package, Linux,
route caches, or systemd isolation. Investigate and review a complete writable
runtime layout and a bounded disk policy before applying it.

**Prototype results:** a disposable custom in-memory handler using Next's
documented API was packaged in the x86-64 Nix experiment, but an image request
terminated the process with exit 139. The cause is not established; x86-64
emulation, native libraries, the experimental handler, and other factors have
not been isolated. This is not evidence that a custom handler is unsuitable.
An attempt to repeat the build on native Linux ARM64 was rejected by automatic
approval review because it would combine a third-party image, a mounted project
copy and network access, creating possible project-data exposure. It was not
run. The lead chose to defer further Linux environment setup if there is no
indication that Forgejo itself requires it. The image failure is a demonstrated
deployment risk, but does not by itself show a Forgejo-specific problem; the
SIGSEGV cause remains unknown. Defer end-to-end Linux package and image testing
to the restored platform or an appropriate available Linux host, and continue
independent migration work. A successful CI package build alone is not an image
request test: verify a preview or equivalent packaged runtime explicitly before
merge/deployment. Do not promote the experimental handler to production.

**Clean-install correction:** the checkpoint's pnpm lock contains two YAML
documents; a clean pnpm 12.9 frozen install rejected it as broken, including
after restoring the initial document marker. Earlier tests missed the full
clean-install failure. In an isolated checkout, retain only the unchanged
project-dependency document and set `pmOnFail: ignore` in the workspace, matching
Kennel's existing shell setting. A clean frozen pnpm 12.9 install then succeeded,
generated Prisma Client, and left the dependency lock unchanged. The project
now uses that combination. The clean macOS installation's unit suite passed
146 tests; the corrected runtime tests were rerun separately and passed.
The source-mode regression test revealed that the symlink tree inherited Nix's
read-only directory modes; the script now makes only newly-created directories
writable. The Linux Kennel derivation evaluates with the revised flake, but it
has not been built. Verify
the lock and full package in Nix and CI. The clean macOS checkout also passed
all seven PostgreSQL integration tests and eight migrations, Next type generation,
TypeScript, and a production build. The combined suite passed 147 unit and
7 integration tests, but its summary printed `unknown` counts because pnpm's
colored Vitest output defeated the existing parser. Strip terminal color codes
in that parser and add a regression test before relying on the summary. After
the fix, the clean combined run passed 148/148 unit tests and 7/7 integration
tests and displayed both counts correctly.
Using that build with source directories made
read-only, the startup script returned health 200 and image MISS then HIT, and
cleaned up on interrupt; the bundled config contains the chosen 256 MB limit.
This still does not prove a Linux Nix build, systemd operation, eviction, or
production credentials. `pmOnFail: ignore`
does not enforce the pnpm version outside Nix; the Kennel shell and CI supply
the pinned version. The dependency lifecycle-script policy remains unchanged.

### Findings review and focused Hono investigation

The lead requested a review. The [security findings report](pr-103-security-findings.md)
inventories all 148 matches and records an initial source-based review of the
six Semgrep findings, all 14 Better Auth matches, and all 15 Hono matches. It
also discusses the five critical-scored matches and records a source-based
initial applicability assessment for every remaining package family. Individual
conditions, transitive runtime paths, deployment, and external configuration
remain unresolved for many matches; the family assessment is not a basis for
blanket exceptions. The 35 Axios and 23 DOMPurify matches are also grouped by
their stated prerequisites and compared with the observed direct calls. The
installed PostHog package contains a product-tour
implementation using DOMPurify, but the extension can be loaded externally;
the hosted configuration, served version and input ownership are unverified. No live
attack or production database inspection was performed. Workflow removal and
security suppressions have not been authorized.

The lead approved further applicability review and investigation of a focused
Hono update. Hono 4 security support ends in April 2027, and Hono 5 is current.
In isolated prototype copies, 4.13.28 and 5.0.6 both passed TypeScript, 26
selected existing tests, and nine temporary session, eligibility, and Calendar
origin tests with mocked dependencies under Node 24. Those results do not cover
the full suite, a clean lockfile install, deployment, browser flows, or CI. See
the report for the upstream support policy, advisory details, and limitations.
**Lead decision:** upgrade directly to Hono 5 in its own focused PR based on
current `origin/main`. Write durable regression tests, update npm's lockfile,
require Node 22.13 or newer and set `.nvmrc` to Node 22, address any necessary
compatibility changes, and run full local checks. After
that PR is merged, incorporate it into the Kennel branch and regenerate and
verify the pnpm lock and Nix dependency hash. Do not assume this clears other
security checks. The lead, who set up PostHog, does not believe Study uses
product tours; this is useful context but not a verified hosted configuration.

Hono implementation is committed as `8781d66` on the separate branch
`upgrade-hono-5`, based on freshly fetched `origin/main` (`9f381f3`). A clean
npm install, Next type generation and TypeScript, 154 unit tests, seven
PostgreSQL integration tests, eight migrations, and a production build passed
locally. The built standalone server returned expected homepage, health and
unauthenticated Calendar statuses using placeholder configuration. A fresh
OSV comparison removed 15 Hono matches (159 to 144) with no new matches; all
other scanner findings remain. Lint matched main's 22 errors and 10 warnings.
The Nix npm hash was recalculated, and the same prefetch tool reproduced the
original hash. The x86-64 Linux Nix package and npm dependency hash built in
an emulated official Nix container with Nix's sandbox and syscall filter
disabled; the packaged runtime was not tested. The Next build logged a Prisma
OpenSSL detection warning despite succeeding, so verify packaged runtime and
engine configuration. Forgejo CI, real login and
Calendar flows remain to be checked. Preserve the Kennel working tree when
incorporating the eventual Hono PR.

**December 28, Hono merged:** Forgejo `main` now points to `8781d66`. The lead
directed us to incorporate that commit into the in-progress Kennel branch and
refresh the pnpm lock, security scans and build evidence. Preserve all existing
uncommitted migration work; record merge resolutions, scanner changes and any
remaining verification gaps as the work proceeds.

**Integration in progress:** Hono was merged as `a431b93`, resolving conflicts
using Kennel's Node 24, pnpm, and Nix configuration. The saved Kennel work was
restored to the working tree. The temporary Git stash and recovery archive
`/private/tmp/study-kennel-before-hono.tar` remain available while verification
is in progress. An initial merge-commit attempt was blocked by automatic
approval review's workspace spending cap; approval access subsequently returned.

The pnpm lock has a provisional Hono-only edit from 4.12.33 to 5.0.6; its
tarball integrity was checked against the merged npm lock and the previously
downloaded package. An isolated frozen lockfile-only structural check passed
with `--trust-lockfile`; the normal supply-chain policy check failed offline
because registry metadata was unavailable. This is not a fresh clean install
or verification of that policy. Re-run the ordinary pnpm resolution, policy
check and frozen install when access is restored. The chosen Kennel helper
does not declare a separate manually maintained pnpm dependency hash in this
flake; verify its actual Nix derivation rather than inventing one.

An isolated copy using previously installed dependencies and the verified
Hono 5 package passed 161 unit tests and TypeScript with Node 24 and the GNU
tools supplied by the package. An initial run using macOS `cp` failed two
packaged-server tests; rerunning with the wrapper's GNU tools passed. A build
attempt with the full PostCSS configuration timed out in the sandbox; an
earlier build that omitted that configuration is invalid evidence. A disposable
database integration run could not begin because pnpm attempted to access the
registry from the sandbox. Nix evaluation could not access the Nix daemon, and
the scanner had no offline advisory database. No fresh security or Linux Nix
build result is available. The old scan had 148 matches, 15 for Hono; 133 is
only a historical subtraction, not a new scan or current advisory count. Once
automatic approval access is restored, finish the merge, regenerate and verify
the lock, then run the real scans and builds. Restore the requested production
data, preview and developer-environment gates before merging the Kennel PR.

**Refresh after approval access returned:** the normal pnpm 12.9 frozen
lockfile check passed its supply-chain policy, and a clean install under Node
24 generated Prisma Client without changing the lockfile. The package change
is limited to Hono 5.0.6; the approved script-denial policy is unchanged. The
clean installation passed 161 unit tests, seven disposable-PostgreSQL
integration tests and all eight migrations, Next type generation, TypeScript,
and a production build. With the standalone output copied to a read-only
package tree, the runtime wrapper returned homepage and health 200, Calendar
status 401 without a session, and image-cache MISS followed by HIT; temporary
files were removed on shutdown. This macOS test does not prove Linux systemd or
production behavior. The lint command still reports the previously deferred
22 errors and 10 warnings.

OSV Scanner 2.7.0 reported 133 dependency matches in the integrated lock: 15
Hono matches were removed compared with the 148-match baseline and none were
added. After the lead authorized the possible telemetry, the standard Semgrep
auto scan returned the same six blocking findings and the same partial parsing
warning as the baseline. See [the findings review](pr-103-security-findings.md). The Linux
x86-64 Nix build of the actual Study package, Kennel manifest, hooks and Prisma
engines passed in an emulated official Nix container with Nix's sandbox and
syscall filter disabled. The hook's Vitest skip and temporary lint/format
exceptions were in effect. The generated manifest declares `web`,
`cmustudy.com`, Postgres and enabled previews. Its extension list includes
`pg_uuidv7`, not `citext`; verify the actual deployment role can apply the
`citext` migration. A successful build is not a Forgejo or packaged-runtime
pass.

**Linux package runtime and hooks:** the first emulated x86-64 build successfully
produced the actual Study service and Kennel manifest, but the hooks check
failed on two non-ASCII dashes in this review's new security-findings document.
Those two dashes were replaced with ASCII, and the Linux checks passed on the
repeat build. Starting the actual Linux Nix package via its runtime script with dummy
configuration returned homepage and health 200 and unauthenticated Calendar
status 401. An optimized-image request terminated Node with exit 139 in two
tries; on the diagnostic retry the runtime directory was cleaned up. This is a
real failure in the emulated test, but neither its cause nor behavior on a
native Forgejo runner is established. The earlier macOS MISS/HIT does not
clear this Linux failure. Investigate before declaring the package runtime or
deployment ready; do not assume the crash is caused by Hono or the cache.
Two direct Node probes narrowed the failure: requiring Sharp from the packaged
app and from the separately built Nix dependency tree each exited 139 before
Next or the cache handler ran. Setting `VIPS_NOVECTOR=1` did not change the
result. These probes all used the same emulated x86-64 container; they do not
distinguish a native-library packaging problem from an emulation problem or
establish what will happen on native Linux.

### Shared security-check exception research

The lead requested an investigation of a temporary exception. The inspected
Kennel revision's `security.nix` runs `osv-scanner scan source .` and `semgrep --config auto --error --exclude .forgejo .` as separate shared checks. The
[Kennel CI guide](https://git.cmu.dev/ScottyLabs/kennel/src/commit/8c3061250bbb0cd144b1134a2ee03cbdd3bbdefa/sites/docs/src/guides/ci.md)
says both checks are always included and the workflow statuses are required;
it does not explicitly state whether project-level scanner exceptions are
permitted. Do not call a scanner feature an approved ScottyLabs policy. The
shared workflow and checks remain enabled; no exception has been applied.

| Check | Scanner-supported targeted option | Consequences and verification |
| --- | --- | --- |
| OSV Scanner | A root `osv-scanner.toml` next to `pnpm-lock.yaml` can list individual advisory IDs, reasons, and expiry dates. The [documentation for the pinned v2.7.0](https://github.com/google/osv-scanner/blob/v2.7.0/docs/configuration.md) uses `ignoreUntil`; newer documentation calls this `effectiveUntil`, which the pinned scanner rejects. | One ID also suppresses its aliases and may suppress the same advisory for another matching package/version in the same lockfile; unrelated new advisory IDs remain visible. The earlier 148 package/advisory matches comprised 146 distinct IDs; after the Hono update the fresh scan reports 133 matches. Each would require a reviewed risk decision; blanket exceptions would hide known findings and do not demonstrate safety. Expiry and ownership require the lead's choice. |
| Semgrep | The [Semgrep documentation](https://docs.semgrep.dev/ignoring-files-folders-code) supports a `nosemgrep: <fully-qualified-rule-id>` comment at a specific finding. Kennel's own source has an example of a rule-specific comment. | It hides that rule at the annotated location, not other rules or files. It has no automatic expiration; a separate tracked removal deadline or enforced check is needed. A file-wide `.semgrepignore` is broader and hides all findings in excluded files. Do not suppress the Calendar security finding without a separate review and lead decision. |

**Isolated tests:** using Kennel's pinned OSV Scanner 2.7.0 and a copy of the
lockfile, a test-only exception for one advisory reduced the reported matches
from 148 to 147; an expired exception restored all 148. The current online
`effectiveUntil` field caused 2.7.0 to reject the configuration, so an upgrade
of the pinned scanner must revalidate syntax and expiry. Using Kennel's pinned
Semgrep 1.180.0 and its `--config auto --error --exclude .forgejo` flags in a
disposable checkout, a rule-specific annotation on the existing test finding
reduced six findings to five without changing the other five. Both baseline
and annotated scans also emitted the same partial-parsing warning for the
privacy page. Neither test changed Study's working tree, proved a finding safe,
or checked ScottyLabs governance. No dated production exception is proposed
until the lead chooses its scope, owner, expiry and remediation sequence.

A workflow-level green status after exceptions would mean the remaining
unignored checks pass; it would not mean the ignored risks have been fixed.
Actual Forgejo statuses may differ because the shared workflow uses `@main`,
the vulnerability database changes, and the platform's enforcement is not yet
verified. Removing or replacing the shared checks with placeholders is outside
the selected plan. If the lead wants actual findings kept visible while not
blocking, a separate reporting/baseline design would need investigation; these
native ignores hide the matching findings in normal scanner output.

### File-by-file implementation plan

Perform independent research and test fixtures while choices are pending; do
not implement an option requiring a lead selection until it is chosen.

1. **Baseline and lock conversion - `package.json`, `package-lock.json`,
   `pnpm-lock.yaml`, possibly `pnpm-workspace.yaml`, `.nvmrc`.** In an isolated
   clean checkout, record Node, npm, pnpm and all resolved versions; import the
   npm lock using the D1 toolchain; compare direct and transitive versions and
   peer/optional resolution. Review the three known changed dev dependency
   versions and any new differences with the lead if they are material. Remove
   the npm lock only when the package, CI and Prisma guard are updated together.
   Set the package-manager/engine declarations to the approved versions and
   record D2's explicit script policy. Verify a fresh frozen install and Prisma
   client generation; do not copy an existing `node_modules` as proof.
1. **Tests and CI - `test/run-all-tests.sh`, `test/run-integration.sh`,
   `test/run-postgres-integration.sh`, `.forgejo/workflows/test.yml`.** Replace
   npm/npx calls with reviewed pnpm equivalents. Replace the npm-lock engine
   lookup with a pnpm-compatible check tied to the installed Prisma CLI; verify
   both matching and deliberately mismatched engine commits. Preserve unit
   discovery, integration ordering, isolated `DATABASE_URL_TEST`, failure
   propagation and job names. Use the approved pinned Node/PostgreSQL tools and
   engine outputs. Add the genuine shared `.forgejo/workflows/ci.yml` only
   according to D5; never use an empty placeholder to satisfy a convention.
1. **Kennel flake - `flake.nix`, `flake.lock`, possible extracted Nix files.**
   Import the documented module, follow approved inputs and cache settings,
   declare `study`, `scottylabs.node`, `scottylabs.postgres`, Ricochet, and
   `services.web` with `cmustudy.com`. Keep previews enabled. Define the actual
   executable with `meta.mainProgram`, preserve the Prisma engine output needed
   by CI, and ensure the service reads Kennel's allocated port and URL. Include
   supported shell systems and Linux package targets; don't claim an Intel Mac
   shell works without testing. Evaluate conventions against the real repo and
   inspect the generated manifest, not a fixture with placeholder files.
1. **Package and startup - `flake.nix` and any new Nix packaging file.** Apply
   D3 after proving a prototype. Generate the Prisma client in an offline Nix
   build with engine versions matching the lock; package the standalone server,
   Next static assets, `public`, migration CLI, schema and migrations with no
   dangling pnpm symlinks. Preserve socket URL/role handling, `HOSTNAME` and
   `PORT`, fail startup when migration fails, and start the server only after
   migrations succeed. Keep only nonsecret dummy values at build time. Prove
   first startup, repeat startup and failure propagation using a disposable DB.
1. **Hooks - Nix hook configuration and any root hook config.** Add generation
   after Kennel's filtered dependency setup; apply D4 and D5 without replacing
   the existing jobs. Inspect actual oxlint/oxfmt/typecheck and generated
   `AGENTS.md` hook results before selecting scoped settings. Preserve the
   lead's deferred lint-cleanup decision; report new checks that would conflict.
1. **Development and onboarding - `README.md`, `devenv.nix`, `devenv.yaml`,
   `devenv.lock`, `shell.nix`, `.gitignore` as appropriate.** Document Lix/Nix
   cache setup, OpenBao login, `nix develop`, Pitchfork, pnpm commands, Prisma
   migration/studio commands, tests and teardown; cover Windows via WSL2. Apply
   D6's local data plan. Remove old devenv configuration only after equivalent
   secrets, processes, hooks, scripts and supported-platform checks are proven;
   assess each old file's actual use rather than deleting it by assumption.
1. **Environment and resources - `secretspec.toml`, `src/env.js` only if
   approved.** Map names and profiles without recording values. Preserve D7's
   chosen public/auth/Calendar behavior and account for `APP_URL`, relay, port,
   socket and `PGUSER`. Study's initial migration runs `CREATE EXTENSION IF NOT EXISTS citext`; the inspected Kennel extension convention lists other
   extensions, so test a fresh deployment-like database and actual role's
   ability to run the migration. Do not assume the default `pg_uuidv7` setting
   provisions `citext` or that a local superuser proves deployed permissions.
1. **Living plan and review - this document.** Record decisions, commands,
   versions, failures, fixes, supported platforms and remaining gates as work
   happens. Keep commits reviewable within the one PR. Revalidate descendants
   after any parent-branch change; push and merge Next, Zod and this PR in order
   only when the lead performs or authorizes those actions.

### Verification and acceptance

| Gate | Required evidence |
| --- | --- |
| Clean install and behavior | Fresh checkout, pinned `pnpm install --frozen-lockfile`, approved script policy, generated client, no unintended lock changes; `pnpm run test:unit`, `pnpm run test:integration`, `pnpm run test:all`, `pnpm exec tsc --noEmit`, build and lint baseline. Preserve the agreed existing lint deferral and report actual new findings. |
| Test safeguards | Automated cases demonstrate an engine mismatch fails, test database cannot equal development DB, unit failure prevents integration, and a disposable DB is cleaned up; avoid redundant tests already covering these contracts. |
| Nix and packaging | Evaluate shell and service outputs, then **build** `checks.x86_64-linux.hooks`, `checks.x86_64-linux.kennel`, and the actual Linux service package on a suitable builder. Inspect manifest service, custom domain, resource, previews and executable; check no missing symlinks or secret values. Evaluate and build ARM Linux where supported and record real coverage. |
| Deployment-like startup | With matching Linux native engines and a disposable PostgreSQL socket/role resembling Kennel, apply all migrations including `citext`, start packaged service, check `/api/health`, homepage and assets, repeat startup, and confirm migration failure blocks readiness. Verify database identity and permissions separately for actual production. |
| Developer systems | Real clean setup on Apple Silicon macOS and available Linux/WSL2 systems: shell, Pitchfork, database, relay, pnpm install, Prisma, tests and app. Mark any unavailable host as unverified; do not imply an evaluation proves it works. |
| Forgejo and preview | Once sign-in returns, push/open the stacked PRs in order; require project CI, actual nixbot builds and applicable shared checks. On the Kennel PR, verify preview URL/status, health, local and preview sign-in/sign-out, session, representative group behavior and Calendar connection/relay. A comment depends on platform token configuration; a green health check is not an auth test. |
| Production and rollback | Satisfy the lead's D8 choice with evidence before merge if merge triggers deployment. Record currently running commit, production database identity, backup/restore and migration/rollback plan; verify running commit, health and representative behavior after rollout. Stop if identity or safe recovery is unknown. |

**Current blockers:** ScottyLabs sign-in and platform-team assistance were last
reported unavailable; confirm access before platform-dependent checks. The
Linux x86-64 prototype build and basic Prisma startup checks described below ran
in a temporary Docker environment with relaxed nested sandbox settings. They do
not prove the current revised package, full Prisma closure, cache behavior, or
nixbot build. The lead chose to defer further Linux environment setup while no
Forgejo-specific need is established. Authenticated flows, preview, and safe
production rollout remain unverified.

**Lead direction for verification:** Docker is now available as a temporary
Linux test aid. Do not make Docker a required development or CI dependency after
the migration; the supported contributor workflow remains Nix and Pitchfork.
Verify the actual builder access and record precisely what Docker testing can
and cannot establish.

**Implementation progress, December 24:** converted the package-manager pin,
test scripts and project CI commands to pnpm/Node 24, imported the pnpm lock,
and added regression tests for unit/integration ordering, argument forwarding
and rejection of a mismatched Prisma engine. The three new tests passed on the
Mac using Node 24. A clean temporary Linux ARM64 install with the provisionally
approved dependency-script policy generated Prisma Client; 144 unit tests,
the Next build and a typecheck after that build passed. Seven integration tests
also passed against a disposable Unix-socket PostgreSQL instance in Linux
ARM64. That Linux run supplied `DATABASE_URL_TEST` explicitly; it did not test
the runner's automatic provisioning path there. Docker is used only in
temporary research copies. An x86-64 Linux Nix prototype built the service and
manifest after copied native libraries were repatched. Its packaged startup
applied all migrations, served health and homepage, and restarted without new
migrations; an unavailable database socket caused migration failure before the
server started. Its image request then exposed the read-only cache crash in D9.
The test database used a local superuser, so it does not establish production
role permissions. Nested Nix sandbox and syscall filtering had to be disabled
inside that container because Docker rejected its seccomp setup, so this is not
proof of a sandboxed nixbot build. The
repository is in an intermediate state: the old npm flake has not yet been
replaced and the npm lock remains.

The pinned pnpm 12 added a separate package-manager boot document to the lock
even during an initially frozen install outside Kennel's shell. The inspected
Kennel shell sets `pm_on_fail=ignore`; pnpm documentation says that setting
changes whether its own pin is written. The locked Nix importer reads the last
lockfile document. Verify a clean install inside and outside the shell does not
silently change the committed lock, and test Nix import with the final lock;
do not claim the lock is reproducible until these are confirmed.
The two-document lock generated in the isolated Linux install matched the
branch's copied lock afterward, and an offline frozen lockfile-only check with
Kennel's `pm_on_fail=ignore` left it unchanged. A full clean install in the
actual shell and Nix build still needs verification.

## Workstream 3A: adopt Kennel public configuration

**Status: next planned workstream.** The combined Kennel/pnpm PR has merged;
start this separate investigation and subsequent focused PR from updated `main`.
The lead approved the sequence, not the implementation decisions below. The
OIDC authentication replacement has also merged; preserve its behavior and do
not expose any secrets.

Kennel's [public-values guide](https://docs.kennel.scottylabs.org/guides/deploying/#public-values)
describes public `PUBLIC_*` entries and a `[scopes.public]` list in
`secretspec.toml`, served as `/_kennel/env.json` to frameworks such as Next.
Only browser-safe values belong there. The guide also describes a local
development copy; verify behavior with the actual pinned Kennel version.

### Initial research and decisions

**Current state:** the app uses `NEXT_PUBLIC_POSTHOG_KEY` and
`NEXT_PUBLIC_POSTHOG_HOST` only in the browser analytics provider. The Nix
package supplies both during the Next build, so the same built artifact uses
the same analytics project and host in preview and production. Local analytics
is optional when the key is absent. The provider initializes PostHog in an
effect and `usePostHog()` returns no client until initialization succeeds;
group actions still work when analytics is unavailable. Existing provider tests
mock PostHog and cover a configured key and an absent key; they do not verify
real delivery or a configuration-fetch failure.

Calendar differs: its client ID is used by the server with server-only secrets;
no active browser code reads it. The identifier itself is public, but that is
not a reason to add it to Kennel's browser-readable scope. The former
public-prefixed name and Nix build fallback are being removed in favor of the
server's `CALENDAR_CLIENT_ID`. The lead reports setting that value in every
OpenBao profile. Verify local resolution and packaged-server behavior and check
preview and production after deployment. Keep the Calendar client secret and
token-encryption key server-only. The obsolete browser Calendar API key is not
used by the current server flow; remove its remaining fixture and documentation
references while preserving tests for missing OAuth credentials. Both Calendar
environment test files passed after that cleanup.

**Platform behavior:** Kennel's guide prescribes `PUBLIC_` names in
`[scopes.public]`, with a JSON file served at `/_kennel/env.json` ahead of the
application and a committed `public/_kennel/env.json` for non-Svelte local
development. The production URL currently responds with a JSON object with no
keys and `Cache-Control: no-cache`; an empty object is expected because Study
does not declare a public scope. The configured infrastructure's Kennel server
source builds the endpoint from the resolved scope and places a proxy route in
front of the app. Study's flake pins a separate Kennel module revision; neither
pin by itself proves the currently running server revision. Test real preview
and production behavior for the new declarations. The endpoint is public:
only values intentionally visible to anyone may be listed. A checked-in local
file is also packaged and must contain no secrets.

Next's installed environment-variable guide confirms that direct
`NEXT_PUBLIC_*` references in client bundles are fixed at build time. Runtime
JSON can instead provide browser-safe values per environment without rebuilding
the app. It also creates a network and initialization dependency: while the
request is pending or if it fails, analytics may be unavailable and early
events may be missed. Preserve app usability and explicitly decide whether to
retry or buffer events; do not silently claim delivery. The existing PostHog
readiness guard provides a starting point but is not a runtime-config loader.
Validate response shape and URL handling, handle non-JSON/HTTP failure and
timeouts, and do not change auth, Calendar or SSR/hydration behavior.

**Lead choices:** if public configuration cannot be loaded or validated, keep
Study usable, skip analytics, and provide a useful non-sensitive diagnostic.
Disable analytics in PR previews. Disable it by default locally and provide a
way to opt in. Production should retain its existing analytics project unless
the lead decides otherwise. Investigate renaming the server-side Calendar
client ID within this PR; that is authorization to research the change, not to
remove the fallback before the affected profile setup and rollout are decided.
Decide and document how a developer opts in locally without risking accidental
commits, how preview's intentionally absent key is distinguished from an
unexpected production configuration failure, and how production public values
are provisioned and verified before removing the current build-time settings.

**Analytics environment trade-offs:**

| Option | Advantages | Costs and limitations |
| --- | --- | --- |
| Same PostHog project everywhere analytics is enabled | Preserves today's deployed behavior and existing dashboards; simplest account setup. | Preview and production events and users mix. Filtering by host or a reliably set environment property can separate views, but does not prevent test data being collected and requires filters to be applied correctly. |
| Separate production and non-production projects | Keeps local/preview test data outside production insights and allows real end-to-end analytics tests. PostHog recommends separate environment projects. | Needs another project, a project token and profile setup; PostHog documents that its free plan includes one project. Check Study's actual plan and account permissions rather than assuming another project is available. Project-scoped settings, dashboards, and feature flags may need separate configuration. Usage across projects shares the organization's allowance and bill. |
| Production project only, analytics off in preview/local | Keeps test data out of production without an additional project. | Cannot verify real PostHog delivery or environment-specific analytics settings on preview/local; only mocked tests and a production smoke test can cover those flows. |

The [PostHog projects guide](https://posthog.com/docs/settings/projects) and
[multiple-environments guide](https://posthog.com/tutorials/multiple-environments)
describe project isolation and filtering. Study currently uses explicit capture
events; this repository search did not find application use of PostHog feature
flags, so don't assume extra flag setup is needed today. Browser analytics may
include automatic events depending on PostHog configuration; inspect current
account behavior before promising that event labels alone isolate all data.

**Local setup trade-offs:** a committed empty development JSON makes first run
simple and avoids generating analytics data by default, but a developer needs a
clear opt-in mechanism to test delivery. A committed JSON pointing to a
non-production project allows immediate verification but sends test traffic
whenever the app is used and requires that project to exist. Pointing local
development at production requires no additional project but contaminates
production data. Public project tokens are publishable browser configuration;
personal API keys and other secrets must never be placed in the file. If opt-in
requires editing the tracked local file, that produces an accidental commit
risk; research an explicit ignored or generated override before selecting a
mechanism, while keeping Kennel's documented local behavior.

**Decisions still pending:**

1. **Local opt-in mechanism:** compare a documented ignored/generated override
   with other approaches compatible with Kennel's static development file;
   choose only after demonstrating that it reliably affects the local app and
   cannot replace the deployed endpoint.
2. **Production public-value provisioning:** evaluate supported profile
   defaults versus explicit OpenBao entries, including handling a deliberately
   disabled preview without a failed deployment and reporting unexpected
   missing production values.
3. **Calendar verification:** identify a safe, non-destructive way to set and
   verify `CALENDAR_CLIENT_ID` in every required profile and test the actual
   Nix package. No browser exposure is intended. Existing tests cover the
   override and old-name fallback; add real bundled-server tests because
   source-level tests alone do not prove the packaged runtime's effective value.

**Production PostHog provisioning options:** (A) put the browser-safe production
project key and host in the production profile as `secretspec.toml` defaults;
this retains reviewable, version-controlled configuration and does not require
a new OpenBao entry, but changing the checked-in default requires a PR and
deployment. (B) declare them in the profile and store their values in OpenBao;
this centralizes settings and can permit a value change without rebuilding the
app, but requires access and per-profile setup and the value changes are not
reviewed through Study's Git history. The configured server source refreshes
resolved public values, but the active deployment's behavior and timing must be
verified, and a browser that loaded configuration once may need to reload the
page. Neither option turns the browser-visible project key into a secret; never
place a PostHog personal API key in public configuration or source. SecretSpec
documents per-profile defaults and provider resolution; confirm the exact
pinned/runtime behavior, including any existing OpenBao value overriding a
repository default, before removing the existing working build settings.
Production data must continue reaching the existing project; preview/local
analytics must remain disabled by default. Missing required public values can
fail Kennel's secret resolution during deployment, so test that deliberately
disabled profiles deploy successfully. The lead requested these trade-offs
before choosing an option.

**Calendar rename research:** this is a configuration-name change, not a
request for a new Google OAuth client. The former public-prefixed fallback is
being removed. The lead reports setting the existing client ID under
`CALENDAR_CLIENT_ID` in the dev, preview and prod profiles. Verify that it
matches the configured client secret through actual Calendar flows without
printing secret values or tokens. If the ID is missing while the other Calendar credentials
are present, existing environment validation rejects the incomplete
configuration, so an uncoordinated rename can prevent the app from starting.
If Calendar is deliberately disabled with all Calendar credentials absent,
preserve that supported behavior unless the lead decides otherwise.

**Lead choice:** provision and verify `CALENDAR_CLIENT_ID` in dev, preview and
production first, then remove the old name and fallback in this PR. This keeps
the final configuration simple but depends on complete setup before deployment;
preserve old OpenBao settings as needed for rollback without retaining the old
name in the updated code. Verify existing rollback requirements and test a
packaged runtime against distinct synthetic build-time and runtime client IDs.
Do not change the Calendar token-encryption key or intentionally revoke existing
Google connections.

**Calendar implementation authorized:** the lead reports setting the existing
client ID under `CALENDAR_CLIENT_ID` in all three OpenBao profiles and directed
removal of the old name, build value, and fallback. Remove the old declaration
and references from active code, tests and contributor documentation; preserve
the optional Calendar behavior and server-side credential validation. Verify
the local resolved value without logging it, run unit and integration tests,
and verify that a built server reads the runtime value. The reported preview
and production configuration still requires deployment verification.

**Calendar implementation verification:** the old public-prefixed declaration,
build input, fallback, active documentation and test references were removed.
The local development shell resolves a nonempty `CALENDAR_CLIENT_ID` without
printing it. Calendar environment tests, all 201 unit tests, all 12 disposable
PostgreSQL integration tests, TypeScript and a production build passed. A
built standalone server started with synthetic settings rejected missing
Calendar ID plus configured credentials and accepted a runtime ID; this proves
the tested configuration behavior without using real database data, but is not
a real Google OAuth or deployed package test. An x86-64 Linux Nix package build
could not run on the Apple Silicon macOS host because no Linux builder was
available; Docker was not running. Verify the actual Nix build in nixbot and
exercise Calendar on the deployed preview and production. No OpenBao values were
deleted; preserve rollback until the rollout is confirmed.

**PostHog source guidance:** Kennel's pinned secrets guide uses OpenBao as the
normal shared provider and directs browser-readable values into the public
scope. Its deployment guide also documents profile defaults for public values.
Both are supported; OpenBao is consistent with the shared-provider workflow and
the lead prefers centralized environment settings. Await the lead's final choice
before implementing the PostHog configuration.

**PostHog OpenBao setup:** the lead added the current Next-prefixed PostHog key
and host to the SecretSpec default profile and reports configuring both in dev,
preview and production. These declarations do not yet define a public scope or
change the existing built-in analytics settings. Kennel's guide instead names
public values with the `PUBLIC_` prefix; investigate direct OpenBao names versus
supported references to the values already stored before choosing a migration.
Regardless of storage, enforce the lead's choice that preview and local
analytics are disabled by default. With the current code, a fresh local shell
that injects the Next-prefixed key may enable analytics during `next dev`, so do
not mistake the present state for the completed design. Do not remove or change
the lead's declarations or OpenBao entries until the naming decision is made.
The lead subsequently chose Kennel's `PUBLIC_POSTHOG_KEY` and
`PUBLIC_POSTHOG_HOST` names and will add the same values to OpenBao under those
names. Investigate production-only scope resolution using synthetic profiles;
the presence of values in preview/dev OpenBao must not enable analytics there.
Keep the earlier values for rollback until the new deployment is verified.

**Synthetic SecretSpec test:** with SecretSpec 0.21.1 from Study's development
shell and a disposable dotenv provider containing both synthetic keys,
declaring the public PostHog keys only in the prod profile and listing them in
the public scope returned both names for prod and an empty object for preview
and dev. This supports the production-only approach without deleting other
profiles' stored values. The configured Kennel server uses SecretSpec 0.22;
verify the actual server and real preview as well. The lead also chose an
ignored local configuration file for opt-in; its creation and loading mechanism
remain under discussion. Configuration loading timing and confirmation that
the new production OpenBao values are present are also pending.
With those synthetic declarations marked optional, removing the synthetic key
still resolved successfully and returned only the host; the application must
detect partial configuration and skip initialization with a diagnostic. Repeat
the missing-key test with the actual pinned server behavior before assuming it
cannot affect deployment.

**Implementation decisions:** the lead reports adding both `PUBLIC_` values to
production OpenBao. Load public configuration in the browser after the page
opens, accepting that events before initialization can be missed. The normal
`pnpm dev` command may create an empty ignored local analytics JSON file when
absent, without overwriting developer settings. The browser uses that file for
development and Kennel's same-origin JSON endpoint in deployed builds. Declare
the two public values as optional in the production profile and public scope;
preview and dev profiles must not resolve them even if OpenBao contains values.
An empty object means analytics is intentionally disabled; malformed, partial,
unreachable or timed-out configuration must produce a diagnostic and leave the
app usable. Keep configuration values and personal API keys out of logs. Test
local file creation and preservation, initialization and failure paths, and
profile isolation. Verify live preview and production configuration separately.

**Implementation progress:** production-only optional PostHog declarations
and the public scope are in place. The old PostHog build inputs have been
removed; the provider fetches runtime configuration after rendering and leaves
analytics off for empty, invalid or unavailable configuration. `pnpm dev`
creates an ignored empty local JSON only when absent. Production OpenBao values
resolved and matched the prior build's public settings without displaying them;
the actual preview profile resolved neither PostHog setting. A separate-port
local development server returned the ignored empty file and homepage HTTP 200.
The final suite passed 211 unit and 12 disposable-DB integration tests, plus
typechecking and a production build. After the lead confirmed the documentation
moves and the affected links were fixed, `nix run .#ci` passed 329 links, OSV
and Semgrep locally.
New files remain untracked and must be included before a Git-based Nix build or
CI run can fully verify them. The x86-64 Linux package, real preview, production
analytics delivery and actual Calendar flows remain to be checked.

Before implementing, map the exact values, defaults and providers for dev,
preview and production, without printing secrets; determine how local opt-in
works with the documented static file and whether any OpenBao setup is needed.
Check whether a separate preview project exists if selected. Review startup,
cache and reinitialization semantics and validate the same artifact with two
different runtime configs. If profile configuration is missing, coordinate its
setup before removing working build-time values. Keep the lead's choices and
verification results current here.

1. Inventory each current `NEXT_PUBLIC_*` use, its consumers, build-time and
   runtime behavior, and actual preview/production differences. Distinguish
   browser PostHog configuration from the Calendar client ID currently used by
   server configuration and from server-only secrets. Do not assume the prefix
   alone means a value must be sent to the browser.
1. Present the lead with a value-by-value mapping and design options for the
   client loader, validation, local defaults, unavailable/malformed endpoint
   behavior, and server-side rendering or hydration. Obtain the lead's choices
   before changing behavior. Describe whether the same artifact can serve
   profiles with different values and any remaining build-time settings.
1. Implement the approved public scope and loader; initialize PostHog only
   with the intended verified values. Preserve Calendar and authentication
   behavior unless a separately approved change says otherwise. Remove old
   build-time values only after all their consumers are migrated.
1. Add focused tests for valid, missing and invalid public configuration,
   environment-specific values, and initialization/fallback behavior; run the
   existing unit, disposable-DB integration, typecheck and build checks. Test
   local development plus real preview and production-profile behavior when
   access returns, verifying that no secret is present in browser responses or
   the generated public configuration.
1. Update onboarding and deployment docs and this plan. Verify the existing CI,
   deployment and rollback behavior, and review the PR independently from the
   Kennel migration. A real deployment and current profile values remain
   unverified until access is available.

## Workstream 4: remove the obsolete Railway workflow

**Status, December 28:** the lead requested this cleanup now in a separate
focused branch, `remove-railway-workflow`. The lead reports it was merged, and
Forgejo `main` now points to the cleanup commit `894a7ee`. The Kennel branch incorporated that commit in merge `6eebd58`.
Railway retirement was confirmed by the lead. Forgejo's public run pages show
successful `test.yml` runs for the Hono, Zod, Next and CI-repair PRs (runs 232,
231, 230 and 228); the Hono run has successful unit and integration jobs.
[Forgejo's documented workflow discovery](https://forgejo.org/docs/latest/user/actions/overview/)
prefers `.forgejo/workflows` when that directory exists. The [public GitHub repository](https://github.com/ScottyLabs/study) identifies itself as a
read-only mirror and its Actions runs API reports zero runs, although its
workflow API still lists the Railway file as active. Both GitHub and Forgejo
branch-protection APIs returned HTTP 401 without authentication; their required
status settings and private integrations are not independently verified. Check
the cleanup PR's actual statuses before merging and record any other consumers
found. Removing this file on main does not rewrite other branches.
Public checks of the five open PR heads found `.forgejo/workflows` on all of
them; four still contain the old file. The `dev` and `stage` branches contain
neither workflow directory. The removal is now included in the Kennel branch. No remote workflow, settings, secrets or Railway resources were
changed.

The lead requested a fresh security review and resolution of the remaining
checks. Initial scans after the merge reported 133 OSV package/advisory matches
and two Semgrep findings; the four Railway-workflow findings are gone. The
test-only dynamic regular expression was replaced with an equivalent literal
for its only selector. With the lead's approval, the existing Calendar tag
length was also made explicit in the decryption call, and a fixture produced
before that change still decrypts. Escaping two privacy-page ampersands keeps
their rendered text while removing Semgrep's partial-parsing warning. The
resulting full Semgrep scan reported zero findings and zero parsing warnings.
All 162 unit tests, seven integration tests, typecheck and production build
passed; the tests used a disposable PostgreSQL database.

The lead chose focused dependency PRs, each subject to a separate decision,
and selected Axios first. An isolated Axios 1.23.0 pnpm lock prototype reduced
OSV matches from 133 to 95 (35 Axios, two form-data, one follow-redirects; no
new matches); it added two proxy-related dependencies. The separate npm-based
`upgrade-axios-security` branch has now been implemented from main. Its actual
npm scan fell from 144 to 106 matches with the same 38 removals and no new
matches. Clean install, 155 unit tests, seven integration tests, typechecking,
production build, placeholder-configuration standalone smoke checks, and the
x86-64 Linux Nix package build under Docker emulation passed. That build used
Nix with sandboxing and syscall filtering disabled and does not verify the
deployed runtime. Real course loading and Forgejo CI remain to be verified. After that PR merges,
merge it into this branch, regenerate the pnpm lock, and repeat the security and
build checks. An independent PostHog 1.467.14 prototype reduced
matches from 133 to 105 (23 DOMPurify, three protobufjs and two OpenTelemetry;
no new matches), but pnpm automatically added three release-age exclusions to
the prototype workspace file. Neither that update nor those policy exceptions
are approved. Recheck package versions, behavior, lock effects and advisories
before proposing a PostHog decision. Better Auth remains its own investigation.
The previous emulated-Linux Sharp crash and production rollout gates remain open.

### Decision pending: scope of the remaining non-authentication fixes

The lead asked whether the remaining non-Better-Auth findings belong in one
PR. Better Auth itself will definitely have a separate PR after investigation;
its `defu` and `kysely` dependencies should be evaluated with that work rather
than changed behind the authentication decision.

| Option | Scope | Benefits and trade-offs |
| --- | --- | --- |
| **A: One compatible lockfile refresh, then investigate residual findings separately if needed (recommended)** | A single PR updates compatible non-authentication dependencies in the existing lockfile: glob, minimatch, picomatch, micromatch, YAML, postcss-selector-parser, source-map-js, semver, fflate, and Babel runtime where resolvable. No direct-dependency major updates, forced overrides, or auth changes without another decision. | One review and full verification cycle for related security maintenance. The changes span different dependency families, so review the entire diff and runtime behavior. Does not promise to clear every remaining advisory. |
| **B: Split compatible updates by dependency family** | Separate the build/test toolchain, PostHog's fflate, and UI/Babel paths into focused PRs, with additional PRs only if needed. | Smaller diffs and easier fault isolation, but more CI/PR cycles and repeated lockfile churn. |
| **C: One broad PR that also attempts to remove every non-authentication match** | Include the compatible refresh plus whatever parent upgrades, major versions, or overrides are required for remaining glob/minimatch findings. | Could clear more matches, but scope and compatibility are unknown; changes could affect unrelated toolchain or Google-client paths. Requires reviewing and choosing those higher-impact changes before implementation. Not recommended without more investigation. |

**Research, not implementation:** disposable npm and pnpm lockfile refreshes
reduced the respective post-Undici/parse5 snapshots from 31 to 19 matches and
from 30 to 19 distinct IDs, with no new advisory IDs. The npm prototype passed
a clean install, 157 unit tests, seven integration tests, route type generation,
TypeScript, and a production build. One still-affected glob advisory moved to
the newer package version; this is the same advisory, not a
newly introduced issue. The remaining 19 are 14 Better Auth, one `defu`, one
`kysely`, one glob, and two minimatch matches. `glob` 10 and `minimatch` 9
remain constrained by parent packages, including sucrase and gaxios/rimraf;
the OSV entries list fixes in newer major versions. Determine actual use and
assess parent upgrades, compatible alternatives, or a narrowly reviewed override
before deciding on another PR. The pnpm experiment used the same three
unapproved PostHog exceptions in its disposable starting copy only; it does not
change the project's policy and is not the real Kennel lock. Real lockfile
resolution, release policy, application behavior, deployment, and CI remain
to be verified. Security advisories and lockfiles can change over time.

**Lead choice:** A. Implement one compatible non-authentication lockfile
refresh, then investigate the residual glob and minimatch findings. Keep
Better Auth and its dependencies in their separate investigation; major
updates or overrides require another decision.
The chosen refresh is implemented on `refresh-remaining-security-lock` from
main. Its npm lock scans at 19 matches, down from 31, with no new advisory
IDs. Clean install, 157 unit and seven integration tests, typechecking,
production build and standalone smoke checks passed. The x86-64 Linux Nix
package built under Docker emulation with sandboxing and syscall filtering
disabled, with the existing Prisma OpenSSL-detection warning. Forgejo CI,
deployed runtime and signed-in verification remain outstanding; the real
Kennel pnpm lock remains pending.

### Remaining glob/minimatch advisories after the compatible refresh

**Ordering question: may security updates follow Kennel?** The lead asked
whether the remaining non-authentication and Better Auth updates must precede
the migration. No new ordering or exception choice has been made. Finishing
migration implementation, local checks and preview research can proceed
independently, but the pinned Kennel security check runs OSV against the
lockfile and the pinned Kennel CI guide says its statuses are required for
main. Unignored advisory matches are expected to fail that check. Actual
Forgejo enforcement and the shared workflow at `@main` still require
verification. A post-migration package-update sequence would therefore need
individual, justified, time-limited exceptions accepted by the project lead
and permitted by the platform, or some separately approved CI policy; the
scanner's technical support for exceptions does not establish platform
permission. The real pnpm lock is stale, so rescan before deciding exactly
which findings would need action.

Deferring a dependency update is a risk decision distinct from passing CI.
The two critical-rated Better Auth matches in the last main scan require
plugins not explicitly enabled by the checked-in configuration, but other
findings, `defu`/`kysely`, deployment configuration, artifact contents and
actual exposure remain unverified. Complete an advisory-by-advisory risk
review and address any applicable high-risk issue before a production rollout;
if residual items are deferred, document ownership, reasons, deadline and
review dates. Do not treat scanner exceptions or a green check as a fix. The
observed deployment was previously on an older commit, so recheck which
version runs and apply the existing database, rollback and deployment gates.
A proposed order is to finish Kennel verification, assess the remaining
advisories and CI options, then decide whether to fix or temporarily accept
each item before the merge/rollout; perform the full Better Auth update-or-
replace investigation as its separate workstream. This is a recommendation,
not an approved policy exception or authorization to deploy.

Main `e93531b` is merged into Kennel. The real Kennel pnpm lock remains the
previous, manifest-mismatched snapshot; it reported 95 OSV matches. A fresh
scan of main's npm lock and a disposable combined pnpm prototype each reported
19 matches: 14 Better Auth, one `defu`, one `kysely`, one glob and two
minimatch. The pnpm prototype inherited the three unapproved PostHog age
exceptions only in its disposable directory; it is not the real Kennel lock.
Semgrep was not rerun and the PostHog release age was not checked, per the
lead's request. Repeat the real pnpm lock refresh, install and scan when the
previously chosen waiting period has elapsed.

The remaining three non-authentication matches are rated moderate by OSV:

- [Glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4):
  an aborted filesystem walk can continue working. The pinned glob 10.5.0
  remains affected; fixes are listed in newer major lines.
- [Minimatch escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4):
  certain text is not treated as the intended literal pattern. The pinned
  9.0.9 remains affected; a fix is listed in 11.0.8.
- [Minimatch pattern expansion](https://github.com/advisories/GHSA-g3hv-75wg-m249):
  specially formed patterns can consume excessive resources when optimization
  level 2 or greater is used. The installed glob sets level 2; that does not
  establish that an attacker can supply a pattern. A fix is listed in 11.0.1.

The observed production npm dependency paths are `tailwindcss -> sucrase -> glob` and `google-auth-library/googleapis -> gaxios -> rimraf -> glob`, with
`glob -> minimatch`. Study does not directly import these tools in its app
source. Sucrase's glob call is in its CLI; no rimraf import was found in the
inspected gaxios runtime source. This narrows the known paths but does not
prove that no other callers or deployed code are affected. User-controlled
patterns, active artifact contents and runtime calls remain unverified.

A disposable npm prototype updated Sucrase 3.35.0 to 3.35.1 and changed direct
`google-auth-library` 10.5.0 to 11.4.1 and `googleapis` 160.0.0 to 191.0.0.
Sucrase 3.35.1 removes its glob dependency; Google Auth 11 and Google APIs 191
resolve gaxios 8, which removes its rimraf dependency. Together they removed
all glob 10/minimatch 9 instances in the prototype. OSV fell from 19 to 16
matches and 16 distinct IDs, all Better Auth or its `defu`/`kysely`
dependencies, with no newly reported matches. Sucrase alone and Google upgrades
alone each left the affected glob via the other parent. A separate prototype
upgrading `googleapis` alone also kept the direct Google Auth 10 dependency and
therefore gaxios 7 and glob 10, alongside nested newer Google packages. Both
direct Google dependencies need coordinated review to eliminate that path.
No overrides were used. The combined prototype passed clean npm install, 157 unit tests, seven
integration tests, route type generation, TypeScript and a production build;
these tests mock parts of Calendar and do not verify real Google authorization,
refresh, event creation/deletion, production behavior, actual Forgejo or pnpm.
`googleapis` is a major update, Study imports its Calendar implementation by
package path, and the OAuth/transport stack changes; investigate release notes
and verify the full Calendar lifecycle before any Google upgrade PR is merged.
Better Auth is not the Google auth client and remains its own investigation.

| Choice | Work | Trade-offs |
| --- | --- | --- |
| A: two focused PRs | First update Sucrase to the compatible version, then separately update Google API and authentication libraries after detailed compatibility work and live Calendar testing. | Isolates the build dependency from Calendar's major updates; the three scanner matches remain until both paths are removed. |
| B: one PR | Update Sucrase and both Google libraries together with the same verification. | Resolves all three npm findings together, but combines unrelated build and Calendar behavior changes. |
| C: investigate before choosing | Keep the current versions while researching parent compatibility and documented upstream support. | Avoids committing to Google major updates until review is complete; known matches remain. |
| D: force dependency overrides | Override the glob/minimatch versions to fixed major lines without updating their parents. | Potentially breaks parent APIs and platform support; version constraints are deliberately bypassed. Not recommended without strong evidence and a separate decision. |

**Lead choice:** pending. These are prototypes and proposals; no production
package version or policy exception has been changed by this research.

**Undici/parse5 merged:** main commit `3493f87` has been merged into the
Kennel branch. The npm lock is not used by Kennel; the combined pnpm refresh
and its verification remain pending under the previously chosen PostHog
release-age policy. The lead requested a scope recommendation for remaining
non-Better-Auth advisories; Better Auth is explicitly a separate PR following
its own investigation. Do not add unapproved age exceptions or combine the
authentication decision into an unrelated security update.

**Vite/Vitest merged; fresh security scan:** main commit `2d498aa` is now
integrated into Kennel. Semgrep auto found zero findings and zero parse errors.
OSV reports 95 matches in the actual stale pnpm lock, 40 in main's npm lock,
and 40 in a disposable combined pnpm prototype. The latter is not the project
lock and carries three temporary PostHog age exceptions only in the prototype.
Refresh the real pnpm lock without exceptions after the selected waiting period,
then repeat the scans and verification. An isolated Undici/parse5 refresh
reduced both current npm and projected pnpm scans from 40 to 31 matches with
no added matches. The lead approved implementing this as a separate focused
PR from main; it is implemented on `refresh-undici-parse5-security` and its
exact npm lock scans at 31 matches, down from 40. Clean installation, 157 unit
tests, seven integration tests, typecheck, production build and standalone
smoke checks passed. The x86-64 Linux Nix build passed under Docker emulation
with sandboxing and syscall filtering disabled, with the existing Prisma
OpenSSL-detection warning. Forgejo, signed-in flows, and deployed runtime
verification remain outstanding. Do not add the temporary PostHog exceptions
to Kennel. See the detailed
[security review](pr-103-security-findings.md), including the distinct remaining
package families and deployment limitations.

**Indirect security refresh merged:** main commit `89f7307` is integrated into
the Kennel branch. Its npm lock is not used by Kennel; the equivalent pnpm
transitive refresh is pending alongside the PostHog lock refresh, which must
wait until PostHog 1.467.14 and its dependencies satisfy release-age policy.
The lead also approved a separate focused Vite/Vitest PR from current main.
After it merges, integrate it and regenerate and scan the combined pnpm lock
without adding unapproved release-age exceptions.
The separate `upgrade-vite-vitest-security` branch now resolves Vite 8.4.6
and Vitest 4.1.12. Its npm scan decreased from 50 to 40 matches with no new
matches, and clean npm installation, 157 unit tests, seven integration tests,
typechecking and production build passed. A disposable combined pnpm lock
fell from 49 to 40 matches, without adding exceptions beyond the three
unapproved PostHog exceptions inherited only by the research copy. Actual
Kennel lock regeneration and checks remain pending; real Forgejo and signed-in
verification are outstanding. The x86-64 Linux Nix package built under
Docker emulation with Nix sandboxing and syscall filtering disabled, while
emitting the previously observed Prisma OpenSSL-detection warning; it does
not establish deployed-runtime health.

**Remaining security research:** see [the current findings review](pr-103-security-findings.md)
for a proposed indirect-dependency lock refresh and a separate Vite/Vitest
candidate. The first reduced a disposable npm scan from 78 to 50 and a pnpm
prototype from 67 to 49; the npm prototype passed a clean install, 157 unit
and seven integration tests. The second reduced an npm prototype from 78 to 68;
its tooling update and cross-platform validation need separate review. Both
were research only. The lead has now approved a focused indirect-dependency
refresh PR before the Vite/Vitest candidate. It is now implemented on
`refresh-security-transitives`, where the exact npm lock scan fell from 78 to
50 matches and clean install, 157 unit tests, seven integration tests,
typecheck and production build passed. The x86-64 Linux Nix package also
built under Docker emulation with Nix sandboxing and syscall filtering
disabled; the deployed runtime, Forgejo CI and signed-in behavior remain to be
checked. Preserve the separate Better Auth
update-versus-replace investigation; after the focused PR merges, integrate it
and rescan the Kennel lock under its existing release-age policy.

**PostHog merged; pnpm lock refresh pending:** `origin/main` commit `1268769`
has been merged into the Kennel branch. Its final manifest requires
`posthog-js` `^1.467.14`, which differs from the earlier 1.467.13 prototype.
Pnpm attempted to add three release-age exceptions for 1.467.14 and its
`@posthog/browser-common` and `@posthog/core` dependencies. Those exceptions
were not approved or retained. The worktree's pnpm lock remains at the
pre-PostHog version and does not yet match `package.json`; a frozen install
cannot pass until the lock is refreshed. The lead chose to wait until the
releases meet the policy, without adding exceptions. The latest of the three
was published December 28 at 20:26:09 UTC; with pnpm's one-day minimum age,
retry after December 29 at approximately 15:26 Eastern, then verify a frozen
install and rerun the actual project lock's OSV scan. Semgrep auto on the merged source reported
zero findings and zero parse errors. A disposable 1.467.14 lockfile with the
three temporary exceptions produced 67 OSV matches (66 distinct advisory
IDs), compared with 95 before PostHog: 23 DOMPurify, three protobufjs and two
OpenTelemetry matches disappeared, with none added. The exceptions exist only
in the disposable prototype. Do not claim the project pnpm lock or CI has
passed until the decision and real refresh are complete.

**Axios merged and rescanned:** main commit `8218bf2` was merged into the
Kennel branch. The pnpm lock was refreshed without adding release-age
exceptions; the Nix npm hash from the npm branch is not applicable to Kennel's
pnpm helper. OSV now reports 95 matches across 93 advisory IDs, down from 133
with the expected 38 removed and no additions. Semgrep auto reports zero
findings and zero parsing errors on a clean snapshot. The largest remaining
family is DOMPurify through PostHog (23 matches), followed by Better Auth (14).
See [the security review](pr-103-security-findings.md) for dependency paths and
limits. The lead selected PostHog browser as the next focused dependency investigation;
do not silently upgrade it or add release-age exceptions. A new disposable
prototype selected `posthog-js` 1.467.13 without adding exceptions to the
pnpm policy. Its OSV result was 67 matches versus 95 (23 DOMPurify, three
protobufjs and two OpenTelemetry removed; none added). This is research,
now approved for implementation as a separate browser-package PR from main;
the version must be reevaluated at implementation time. Prototype typechecking and 16 selected group tests passed,
but the tests mock PostHog and cannot verify real analytics delivery. A clean frozen install and the full Kennel test suite
passed with Node 24 and the Nix-provided GNU utilities: 163 unit and seven
integration tests, after all eight migrations. An initial macOS test run used
Apple `cp` and failed two packaged-server tests; the GNU-tool rerun passed. The separate PostHog browser branch now resolves npm 1.467.14 from
`^1.467.13`; its npm scan fell from 106 to 78 matches. The 1.467.13 pnpm
prototype passed policy without exceptions, but the pnpm lock must be resolved
again and tested after the focused PR merges. Its real analytics delivery and
Forgejo checks remain outstanding. Its clean npm install, 157 unit tests,
seven integration tests, typecheck, production build and Linux Nix package
build under Docker emulation passed. That emulated build disabled Nix
sandboxing and syscall filtering and does not verify the deployed runtime.

1. Verify the cleanup PR runs the existing Forgejo unit and integration jobs.
   Inspect required-status settings and any private integrations if access is
   available; record the remaining unknowns if not.
1. Keep `.forgejo` and remote Railway resources and secrets in place. Confirm
   this cleanup has no active consumers before merging.
1. Perform an appropriate preview check once the Kennel path is restored.

**Acceptance:** consumer checks and any remaining limitations are documented;
the obsolete file is gone; current PR tests still run; no deployment resources
or unrelated configuration are removed. If a live consumer exists, stop and
agree on its migration before deletion.

## Workstream 5: shared Kennel CI

**Status: decision reopened by platform research.** The lead chose to keep the
project-owned Forgejo tests; that remains the baseline. Current Kennel's
manifest convention requires a `.forgejo/workflows/ci.yml` file, and its CI
guide says governance requires the shared workflow's statuses. Whether that
policy is enforced for this repository and whether another compliant workflow
is supported are not yet confirmed. See the choices in workstream 2. Any
shared checks should be considered in addition to the existing tests unless the
lead separately decides otherwise; no transition implementation is approved.

## Workstream 6: package manager and runtime

**Status: the lead chose a combined Node/pnpm and Kennel PR.** The concrete
candidate plan and remaining decisions are in workstream 3. Deno is a
JavaScript/TypeScript runtime with a built-in task runner,
dependency management, and development tools. Node is another JavaScript runtime;
npm manages this project's Node dependencies and scripts. They can coexist:
using a Deno task to launch a Node program does not mean the program runs on
Deno. #103 demonstrates that distinction by using Node for parts of this app.

Deno can provide integrated tooling and consistency with a platform's Deno
helpers. Adopting it also changes lockfiles, installation, scripts, developer
habits, and sometimes Node-package/native-addon compatibility. A mixed setup adds
another runtime to learn and debug. Neither a flake module nor the word
"Kennel" alone proves Deno is necessary: current Kennel documents both Deno and
Node paths, but its provided Node path uses pnpm. An existing npm derivation
evaluated as a service package in the limited workstream 2 prototype; full
repository conventions and a Linux build still need verification.

**Lead direction:** use Node + pnpm as part of the combined Kennel work, subject
to completing its testing and remaining design decisions in workstream 3.
Retain Node for the app unless a separate runtime change is approved.

## Workstream 7: product and dependency modernization

**Status: Next 16 and Zod are committed locally, awaiting PR verification;
other modernization is deferred.**
Assess the flagged production dependencies and deployed applicability promptly,
including Next and Better Auth. Record potential Tailwind, Zod/other dependency, lint and
formatting, UI/hook, and Calendar changes from #103 for separate assessment. For
each, identify the need and obtain human design input. If approved, create a
focused PR with its own tests and review rather than importing the whole #103
diff.

## Workstream 8: authentication follow-up

**Authentication review, implementation approved:** the lead chose to reject
sign-ins with missing or blank Andrew IDs. Escape LDAP filter values, reject
ambiguous results, preserve existing names when claims are missing or blank,
invalidate eligibility on ID changes, and guard in-flight directory checks
against saving or returning results for the wrong ID. Add focused tests and
run the full verification suite without modifying local user data.

The LDAP search interpolates
the Andrew ID without filter escaping. This predates the OIDC PR but is a real
defense gap; the installed `ldapts` 8.2.0 provides `escapeFilter`. Avoid assuming
a restrictive Andrew ID format until university-supported rules are established.
The new OIDC sign-in also replaces a missing username with null and a missing
name with the email, which can erase useful existing values. Empty strings need
consideration too. Separately, when a
nonempty Andrew ID changes, cached eligibility is keyed by user rather than the
ID; invalidate it atomically so an old result is not reused.

**Review-fix verification:** the implemented fixes escape directory filters,
require exactly one directory result, reject missing or blank Andrew IDs,
preserve existing names on missing/blank name claims, and invalidate cached
eligibility when an ID changes. The database-backed race test confirmed an
in-flight lookup for the old ID is discarded. The full suite passed (193 unit,
12 integration), TypeScript and production build passed, and a focused Semgrep
scan reported no findings. The existing directory lint findings remain deferred
under the lead's earlier lint-cleanup decision. The lead confirmed real local
sign-out and sign-in work after the fixes. Forgejo checks remain to be confirmed.

**Secret-name decision:** the lead provisioned a new `AUTH_SECRET` in OpenBao
for dev, preview and production; Study has no staging environment. Update the
application, secrets declaration, tests and build placeholders to require only
`AUTH_SECRET`, without a fallback. Leave the existing OpenBao secret untouched
for the live Better Auth deployment and rollback. Carry the renamed placeholder
into the separate Kennel branch when the authentication changes are integrated.

**Latest lead direction:** preserve the previous seven-day session renewal for
active users; the lead confirmed sign-out and back in, profile updates, group
creation and Google Calendar event creation work locally. Investigate the
PostHog initialization error seen during group creation. The lead wants a real
new-user sign-in test before a PR but has not authorized removing their local
user; do not delete or reset that user without explicit instruction. Review
authentication security, verify the now-mature PostHog version in the Kennel
lock, complete verification and documentation, and do not open a PR yet.

**Lead direction:** investigate the `openid-client` and Ricochet approach first;
if it works without complex workarounds, implement it and verify it fully. Stop
and reassess with the lead if it proves unsuitable. Further Better Auth
upgrade research is deferred. Preserve existing user data and use disposable
databases for experiments. A one-time sign-out is acceptable. Account mapping,
session behavior and rollback require further verification. The lead chose to
retain the existing account tables and Keycloak
identity links as the initial design and accepts a one-time sign-in. A synthetic
`openid-client`/Ricochet relay test passed, followed by a real local Keycloak
sign-in confirmed by the lead. Implement the integration using existing account
links and preserving the tables. Verify sessions, existing/new users, access
controls, rollback, automated tests and local signed-in flows before a PR.
Work in progress: Study now uses `openid-client` and retains the existing
Keycloak account table; Better Auth has been removed from the npm dependency
graph. New cookies require users to sign in once. The implementation renews
active seven-day sessions, signs short-lived flow cookies with `AUTH_SECRET`,
and preserves old account/session records for rollback.
Focused and database-backed tests passed, including existing account mapping,
group continuity and sign-out. After the secret rename, the broader suite passed (180 unit and ten
integration tests), TypeScript passed, and a production build passed with test
environment values. A fresh OSV npm-lock scan found the three already-known
glob/minimatch matches and no Better Auth matches. The lead's real application
lockfile review, Kennel pnpm/Nix validation, and Forgejo CI remain outstanding;
do not merge yet. The lead subsequently confirmed real
local Study sign-in works and their course list remains.
The lead's initial real local sign-in reached the app callback but failed; the
callback originally logged no diagnostic category. Added token-free failure
stage logging; the lead's retry identified `email_unverified`. Both the ID
token and UserInfo explicitly set `email_verified` to false. The lead chose to
allow existing linked users and new users to sign in while recording the email
as unverified; do not link an existing account by email alone. The subsequent
real local sign-in and existing course list worked; other local flows and data
continuity still need verification. Study uses email for
blocking, so review the implications of relying on Keycloak's unverified email.

**Latest verification:** seven-day active-session renewal is implemented and
has automated expiry, renewal and logout tests. The lead confirmed the PostHog
error no longer appears after the optional analytics initialization fix. The
lead reports ScottyLabs sign-in uses university SSO and email addresses cannot
be changed, so they do not consider the unverified-email concern material; that
identity-policy assurance has not been independently verified. The strict pnpm
release-age refresh succeeded in a disposable combined Kennel/auth copy and
selected PostHog 1.467.14 without exceptions. A frozen pnpm install, Prisma
generation and its tests passed (177 unit and ten integration) when run with
the GNU tools used by the package; the initial macOS-tool run failed two known
packaged-server tests because BSD `cp` differs. The combined Linux x86-64 Nix
service package also built in Docker emulation with Nix sandboxing and syscall
filtering disabled; it was not deployed or runtime-tested. The pnpm lock scan
still reports 49 package/advisory matches due to older resolved dependencies.
A disposable fresh-lock experiment reduced this to the same three glob and
minimatch matches as npm, but also changed many direct resolved versions,
including Prisma 5.16.1 to 5.22.0; this may conflict with pinned Nix engines.
It has not been applied, approved, or built. The age-compliant lock has not yet
been applied to the Kennel branch. A narrower disposable pnpm refresh of the
flagged indirect dependencies kept the manifest and Prisma 5.16.1 unchanged,
reduced the scan to three glob/minimatch matches, passed strict release-age and
frozen install, and passed 177 unit and ten integration tests using GNU tools.
This targeted lock has not been applied or Nix-built. Choose a focused refresh
plan before using either prototype. The required real
new-user sign-in test was completed successfully by the lead after explicitly
authorizing deletion of the sole local development user. The app's production
and Forgejo/preview checks remain to be verified after the appropriate PRs.

Local PostHog initialization previously failed because the development shell
has neither `NEXT_PUBLIC_POSTHOG_KEY` nor `NEXT_PUBLIC_POSTHOG_HOST` set; the
app now safely skips capture when no key is present. Inspection of the public
production layout bundle confirmed the configured project key and host are
embedded in the PostHog initialization call. This establishes frontend build
configuration, not successful event delivery or runtime environment values.

OpenBao checks resolved `AUTH_SECRET` in dev, preview and production without
printing its value; all three values had the expected 64-character hexadecimal
format, and test cookies were signed and verified using each profile's secret
without displaying it. This verifies format and operation, not randomness. The current npm Nix dependency
hash was recomputed after the package-lock change. The lead re-entered the
development shell and confirmed sign-out and sign-in with `AUTH_SECRET` work.
The secret rename in the separate Kennel branch and its actual package/check
verification remain outstanding.
The current npm-based x86-64 Linux Nix package built successfully under Docker
emulation with sandboxing and syscall filtering disabled. Prisma emitted its
OpenSSL detection warning during static page generation; this does not establish
packaged runtime behavior. Runtime and deployment verification are still needed.

**Status: OIDC implementation in progress on `investigate-better-auth`, rebased
onto `origin/main` at `36b9607`; real local sign-in and the existing course
list were confirmed.**
The Kennel work remains committed separately on `research-kennel-migration` at
`ac2e323`. See [the authentication investigation](better-auth-investigation.md)
for current advisory results, tested update candidates, replacement options,
unresolved questions, and the proposed verification before implementation.

The lead approved the OIDC implementation with Keycloak, Ricochet and the
existing account tables. See the investigation for prior alternatives and
evidence; remaining behavioral decisions still require the lead's input.

## Decision and evidence log

**Kennel integration after the authentication PR:** origin main at `6de925d`
has been integrated into the Kennel branch, including OIDC authentication, the
local directory-check bypass, and the reviewed directory and profile fixes.
The Kennel build and checks now use `AUTH_SECRET`. The real pnpm lock was
refreshed with strict release-age enforcement and no exception; PostHog
1.467.14 is now old enough. An OSV scan of that lock found 50 package/advisory
matches and no Better Auth matches. A previous targeted pnpm refresh prototype
reduced 49 matches to three without changing the manifest or Prisma version;
that was an earlier snapshot and is not applied to this branch. Reassess its
current result and agree on dependency changes and the remaining findings
before treating the shared security check as passing.

The lead directed that this pnpm-only refresh belong on the Kennel branch,
because main still uses npm. The tested targeted refresh was transferred here
and the temporary branch from main was discarded. The refresh reduced the
prototype scan from 50 to three matches without changing `package.json`, Prisma
5.16.1, or the reviewed pnpm script and release-age policy. A frozen pnpm
install, 193 unit tests, 12 integration tests, typechecking and production
build passed against the prototype on main. Repeat verification against this
branch and its actual Kennel package. The remaining moderate findings are glob
10.5.0 (GHSA-3g3m-2fjr-6pw4) and minimatch 9.0.9
(GHSA-c859-jr93-m5j4 and GHSA-g3hv-75wg-m249). Investigate the actual
dependency paths and available fixes; no risk acceptance has been decided.
The OSV check is expected to fail on unsuppressed matches.

**Follow-up investigation:** the committed Kennel lock scanned with three
moderate glob/minimatch findings. A newer disposable lock-only prototype
updates Sucrase 3.35.0 -> 3.35.1 and gaxios 7.1.3 -> 7.3.1 within their
existing version ranges. It removes both affected glob paths and scans with
zero OSV matches, without changing the manifest or policy and without an
override. Frozen install, 201 unit tests, 12 integration tests, typecheck and
placeholder production build passed in the prototype. At that point, applying
it awaited the lead's decision. See [the security review](pr-103-security-findings.md)
for advisory conditions, dependency paths and limits of the evidence.

**Lead decision, December 30:** apply the compatible Sucrase and gaxios
lockfile refresh on the Kennel branch. The actual refreshed lock installs
with frozen pnpm and reports zero OSV matches. The configured Semgrep check
passes with zero findings and one partial parse in `directory.test.ts`.
All 201 unit tests and 12 integration tests, typechecking and a production
build with placeholder settings pass. The manifest and reviewed pnpm policy
are unchanged. The x86-64 Linux Nix service package built in a disposable
Docker environment under CPU emulation with Nix sandboxing and syscall
filtering disabled. This verifies the package build, not its deployed runtime;
Calendar behavior in the packaged runtime and Forgejo preview remain to be verified.

**Lead local verification:** the lead ran the app on the Kennel branch,
created an account, signed out and back in, and created a group that was
successfully added to Google Calendar. This verifies that local flow, not the
packaged Linux runtime or preview. The README and detailed development guide
now have explicit macOS/Linux and Windows/WSL setup steps, and the feature
workflow describes the PR-preview sequence without OS-specific instructions.

**PR #125 verification, December 30:** the original PR commit `fae7f42` passed
the shared CI workflow and both project test jobs. After documentation commit
`57779d7`, the test jobs and nixbot evaluation/build passed, but shared CI
failed because its link checker timed out on VS Code's download and WSL guide
URLs. OSV and Semgrep passed on the runner. The same links passed the local
check; that does not establish why they timed out from Forgejo. The shared
workflow call and its nested check appear as two failing statuses for the same
underlying job. Investigate repeated runner timeouts before changing the check.

The lead reran the same workflow; attempt 2 timed out on the same two VS Code
URLs while OSV and Semgrep passed. Replace the affected documentation links
with Microsoft Learn's installation and WSL setup guides, which link to the
official downloads. These alternatives passed the local link checker. The real
runner must check the new commit; do not weaken the link checker or assume that
a local pass proves the runner can reach the replacement hosts. With the new
links, `nix run .#ci` passed locally: 326 links, OSV and Semgrep.

Kennel's read-only `pr-125` record reports commit `57779d7` deployed with the
web service active and healthy at `https://study-web-pr-125.scottylabs.net`.
The homepage and `/api/health` returned HTTP 200. The PR had no deployment
comment; the cause is not established. Health does not verify sign-in,
Calendar, optimized images, or production rollout. The production branch
record still showed the older deployed commit and a newer pending request;
verify database continuity and rollback before merging.

**PR #125 update:** after documentation-only commit `8e2ddf2`, all Forgejo
checks and nixbot evaluation/build passed, but the preview request failed at
Kennel's `systemd` stage. The prior `57779d7` web service is now marked failed
and the preview homepage and health endpoint return HTTP 502. The commit did
not change the app, Nix configuration, lockfile, or runtime wrapper; this does
not prove the deployment failure's cause. Kennel's public record gives a stage
but not the error details, and Grafana's log APIs require authentication.
Inspect the deployment logs and native systemd behavior before declaring the
preview or production rollout ready. Production's existing web service still
reported healthy. The lead shared the deployment log: systemd returned
`org.freedesktop.systemd1.UnitExists` because the preview service unit was
already loaded or had a fragment file. This is a failure creating the named
systemd unit, before the new service can be started; it does not establish
why the old unit remained loaded. Inspect platform behavior and available
recovery options before making or recommending operational changes.

**Deployment reliability and preview comments, December 30:** the later PR
commit `d8442d8` deployed and the lead confirmed that the preview opened again.
The preceding `UnitExists` error is a platform deployment failure, not a failed
Study test. The changed commit was documentation-only; that makes a change in
the app an unlikely explanation, but does not identify the exact systemd cause.
At 19:28 local time an earlier replacement stopped the service, whose process
exited with status 143 and was marked failed, before a new service started.
That successful replacement does not establish the unit state at the later
19:46 failure.

The public infrastructure configuration pins Kennel server source at
`259b38a7dcebc53a6d6cbec2d644ab1950e2c679`; the revision actually running on
the host has not been independently confirmed. In that source, Kennel stops the
old transient unit, waits for its stop job, resets failed state, and starts a
new transient unit with the same name. It does not check the stop job's result,
continues after a stop timeout, and does not confirm that the old unit has been
unloaded before creating the replacement. Stopping and unloading are distinct:
[systemd's unit documentation](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html#Unit%20Garbage%20Collection)
describes several reasons a unit can remain loaded. A timing issue, a retained
failed unit, a competing deployment, or a conflicting unit file are possible;
the evidence does not distinguish them. Kennel stops the old service before the
new one is healthy, so a failed replacement can leave preview or production
unavailable.

Before choosing a platform change, confirm the running Kennel revision and
inspect the service and Kennel logs around the failure. Evaluate a focused
stop-and-start hardening fix (handle failed stop jobs and timeouts, confirm unit
release, and use bounded retries only for a confirmed name conflict) against a
larger rollout design that starts a separate candidate, checks health, switches
traffic, and only then retires the old service. The latter needs careful design:
the current unit name also determines the service's system user and port, and
database access, migration compatibility, concurrent deploys and rollback must
continue to work. Neither approach is implemented or verified. Reproduce and
test first deployment, repeated replacements, stop failures, persistent unit
conflicts and overlapping deploys on an isolated real Linux/systemd environment;
verify failure handling and production rollback as well as healthy previews.

The [Kennel preview guide](https://docs.kennel.scottylabs.org/guides/previews/)
specifies a sticky PR comment after successful deployment and a Forgejo token
with `write:issue` permission. PR #125 has no such comment, and the inspected
commit also lacks the `kennel/deploy` status expected from the configured source.
The public infrastructure declares a token file, but that does not prove the
running server has a working token, sufficient permissions, correct project
ownership metadata, or the expected revision. Inspect Kennel logs for failed
comment/status requests and confirm the running configuration without exposing
the token. Restore and verify creation and update of a single comment through
the supported platform mechanism; do not assume a Study workflow workaround is
needed. The missing comment and the unit failure are separate symptoms whose
relationship has not been established.

**Fuller Grafana logs:** the lead subsequently found that Kennel logged a stop
timeout immediately before the failed deployment's `UnitExists` error. Kennel
then attempted to restart the unit twice; each attempt also timed out and hit
`UnitExists`. The logs confirm that the timeout preceded the name conflict;
they do not show why the stop job timed out or why the unit remained loaded.

Both the first successful deployment and the later recovery deployment logged
`failed to post PR deployment comment`, reporting an error decoding the
Forgejo comments API response. The configured server source requests and
deserializes the existing comments before creating or editing the sticky
comment; if the running revision matches, this occurs during that read, before
creating the comment. An unauthenticated read of the endpoint currently returns
an empty JSON array, which is valid for the configured source. This does not
establish what the host received with its credentials at deployment time.
Investigate response status, content type, redirect destination and the nested
decode error safely; do not log tokens or full potentially private response
bodies. Confirm the deployed revision, reproduce with representative Forgejo
responses, and test comment creation and update after a platform fix.

**Additional Grafana evidence:** immediately before the recovery deploy, Kennel
repeatedly logged `unit crash-looping; leaving stopped until redeployed` for the
Study preview, with an empty result and zero restarts. In the configured
Kennel server source, the reconciler emits this message for any unit in the
systemd `failed` state, not only a verified crash loop, and leaves it stopped.
The same source requests the service-specific `Result` and `NRestarts`
properties through the generic Unit interface and silently defaults on read
errors. Investigate reading these properties from the Service interface and
accurately distinguishing an actual crash loop from a failed rollout. These
logs explain why the service was not automatically recovered, but do not prove
that the Study app crashed, why the original unit remained loaded, or which
revision is running. Verify the diagnosis and any recovery policy using a real
systemd test; avoid unsafe automatic retries for genuinely crashing services.

The earlier preview-unit query returned no lines; obtain systemd journal details
from the affected time if available. Do not infer a permanent fragment file or
the exact response format from the current logs.

**PR #125 readiness:** on commit `a321870`, the preview reported healthy and
its health endpoint returned HTTP 200; nixbot and the unit and integration jobs
passed. Shared CI failed because the new preview URL example in
`general_workflow.md` was parsed as an invalid link. The example was corrected
locally and `nix run .#ci` passed, including links, OSV and Semgrep. Commit and
push the correction and verify the new commit's real Forgejo checks and preview.
The lead has verified authentication and Calendar locally; actual preview
sign-in, group and Calendar behavior still need confirmation. Production still
reports the much older `2eef5b0` deployment while `6de925d` is pending, so the
first deployment includes the intervening authentication and package changes.
Confirm the production database and a usable backup/restore and rollback plan
before merging; also account for the observed platform replacement failure and
monitor the production deployment and critical flows after rollout.

**PR #125 review decisions:** the lead chose to keep the CI Prisma-engine
version check, ignored `.scottylabs` state, Apple Silicon target, Kennel flake
inputs, packaged-server script, feed test and privacy-page edits. Remove the
obsolete Kennel prototype diff. The older Calendar test helper had no tracked
callers, so it was removed; the active integration suite uses
`DATABASE_URL_TEST` and a disposable database. After both removals, 201 unit
tests, 12 integration tests and `nix run .#ci` passed locally. This does not
rule out an individual developer's untracked script referring to the helper.
No other review changes are authorized by these choices.

The actual `nix run .#ci` network-check command passed OSV and Semgrep but
failed its link checker: the Kennel features guide returned 404, the Tartan
Vote auth documentation connection failed, and the npm Hono version listing
returned 403. The lead approved replacing those links with the governance and
local-development guides, Tartan Vote's source guide, and the npm registry's
distribution tags. A subsequent `nix run .#ci` passed all 294 link checks,
OSV and Semgrep. This local result does not establish the Forgejo PR status.

The unrestricted Semgrep scan reported two mutable action-reference warnings in
the test workflow and five internal/partial parsing errors. The shared Kennel
command excludes `.forgejo`; it returned zero findings and passed, but reported
one partial parse in `directory.test.ts`, so coverage is not complete. The
warnings concern `actions/checkout@v4`; the platform's shared workflow at
`@main` is a separate reference that the lead explicitly selected. Review
the warnings and partial parse rather than treating them as security fixes.
Real Forgejo checks and the preview deployment can only be confirmed after
opening a PR. The merged branch's frozen pnpm install, 201 unit tests, 12
integration tests, Next route type generation and TypeScript check passed
locally. The latter used non-secret placeholder configuration outside the
development shell. The Linux service-package build result is recorded above;
packaged-runtime and platform verification remain outstanding.

| Topic | Status | Next input |
| --- | --- | --- |
| CI authority | Project-owned Forgejo tests retained; PR #111 merged and both jobs passed. | Verify failure propagation on Forgejo and required statuses separately. |
| Kennel compatibility | Production is healthy at the old commit; `a9c72c0` is pending. Missing manifest is a strong source-supported explanation. | Confirm deployed platform revision and choose a minimal implementation and rollout. |
| Railway workflow | Railway retired; removal prepared on a separate branch. | Verify cleanup PR statuses and accessible branch settings before merge. |
| Development environment and systems | Pending. | Lead chooses after supported options and team needs are established. |
| Platform pin and Prisma/package approach | Pending; an existing npm package evaluated successfully in a prototype manifest. | Lead chooses pin strategy; build and test on Linux. |
| Shared Kennel CI | Reopened: current conventions require a workflow file and documentation describes governance-required statuses. | Confirm policy and choose an approach that preserves project-owned tests. |
| Package manager/runtime | Pending; compare Node + pnpm, Node + npm, and Deno tooling against the full project. | Lead chooses after prototypes and trade-off review. |
| Auth | Preserve architecture; triage flagged advisories now. | Assess applicability and present any remediation to lead. |
| Other modernization | Next 16 in progress; unrelated changes deferred. | Prioritize findings and assess other changes separately. |

## Final workstream: lint and formatting cleanup

**TypeScript follow-up, explicitly scheduled:** investigate Kennel's `tsrs`
checker and the `baseUrl` configuration incompatibility; identify safe config
changes, compare its diagnostics with `next typegen` plus the existing `tsc`,
and discuss any behavioral or module-resolution impact with the lead. After
approval and verification, restore the supported checker and remove the
temporary typecheck override. Restore Kennel's lint and formatting hooks as
part of this cleanup after reviewing and addressing their findings.

**Lead decision, December 23:** keep the Next 16 ESLint migration and defer all
current lint findings to one focused cleanup PR after Kennel migration and the
other PR #103 work has been implemented or ruled out. The classification below
records known caveats; do not silently disable rules or change application
behavior merely to get a green lint run. Any newly observed actual regression
is separate from deferring the current diagnostics.

**Important qualification:** the current lint results are not all formatting
recommendations. On December 22 the new configuration reported 22 errors and
10 warnings. React hook/ref diagnostics flag possible rendering correctness or
performance concerns; unbound-method and unsafe-assignment rules flag possible
correctness/type-safety risks; and replacing `||` with `??` can change behavior.
Some findings are stylistic or affect tests only. A lint warning is evidence
to investigate, not proof that a bug exists. Before deferring a particular
finding, inspect its actual code and usage, distinguish new migration-caused
regressions from pre-existing issues, and discuss any material correctness or
security risk with the lead. Migration-related defects should be fixed in the
Next PR rather than deferred just because a linter reported them.

**December 22 classification:** `npm run lint -- --no-cache` reports 22
errors and 10 warnings. The recorded pre-upgrade run had 6 errors and 3
warnings; the current config and plugin versions differ, so this is a
comparison of diagnostics, not an apples-to-apples proof of new defects.
The 6 previous errors are still reported. The 16 additional error reports are:

- Two React ref diagnostics and one nullish-coalescing diagnostic on
  `StoreProvider`. The PR changed the initial ref value from `undefined` to
  `null` to satisfy React 19 types; both are falsy and the existing lazy
  initialization creates the same store. Reading the ref during render remains
  a React rule concern, but this is not evidence of a demonstrated regression.
- Eight `react-hooks/set-state-in-effect` diagnostics on unchanged code:
  landing-page redirect state, edit modal initialization, group sharing,
  shared-group loading, live group details, block-list loading, profile summary,
  and theme initialization. They can involve extra rendering or transient UI
  states; one asynchronous block-list call may be conservatively flagged. They
  do not establish that the upgrade broke these flows. The share-action tests
  pass, but the upgraded React timing exposed a test that needed to wait for
  mobile detection; verify actual mobile behavior, including the initial state.
- One unbound-method diagnostic in an unchanged shared-group **test** assertion,
  one `prefer-find` diagnostic in unchanged auth-client code, and three
  optional-chain recommendations in unchanged Calendar code. Review the latter
  carefully against existing security and authorization behavior; a style rule
  alone does not justify changing it. The remaining previous unbound-method and
  unsafe-assignment diagnostics are in tests, while nullish/dot-notation
  diagnostics include application code and must not be auto-fixed blindly.

The current 10 warnings concern type-only imports or unused declarations; none
is a demonstrated runtime regression. The profile-summary hook also has an
independent potential stale asynchronous response when its user or enabled
state changes; that pattern predates the migration and is not proved by the
lint diagnostic. Review and test it separately rather than assuming the new
rule created it. A targeted run covering sharing, shared groups, group creation,
and theme hydration passed 23 tests; it does not establish all browser timing,
authenticated flows, or absence of regressions.

On December 23 the lead confirmed that all of these existing lint findings
should wait for the later cleanup PR. The lint command remains failing and is
not an existing project-owned Forgejo test gate; do not describe it as passing.

The existing documented `devenv shell` successfully started on December 22
with an audit reason and reported Node `v22.23.3`. It automatically installed
git hooks and ran the environment's formatter. This verifies shell entry only,
not `devenv up`, the local database, real sign-in or Calendar. The Next branch
is suitable for the lead to start local validation and for a PR to exercise
Forgejo CI, but is not verified merge-ready until those checks are complete and
behavior-relevant lint findings have been assessed. Preview and production
remain blocked by the separate Kennel migration.

1. Preserve the lint command and track the current results; do not make lint a
   required CI gate until the lead chooses the timing and the baseline is clean.
1. After the other workstreams, record a fresh lint and formatting baseline,
   group findings by rule and risk, and decide the scope with the lead. Examine
   behavior-sensitive changes individually and add tests where warranted.
1. Implement and review the agreed changes as a focused PR, run the full test
   suites and relevant app flows, and verify `npm run lint` succeeds. Separately
   decide whether to make lint a required local/CI check and revisit ESLint 10
   once compatible with the Next dependency graph.
