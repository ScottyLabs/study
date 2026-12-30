# Shared CI findings review

**Update, December 30:** the lead approved applying the compatible Sucrase and
gaxios refresh to the Kennel branch. The refreshed actual lock now reports zero
OSV matches. Frozen pnpm install, 201 unit tests, 12 integration tests,
typechecking and a placeholder production build pass. Kennel's Semgrep command
returns zero findings with one partial parse in `directory.test.ts`. The x86-64
Linux Nix service package built under Docker emulation with Nix sandboxing and
syscall filtering disabled. Real Google Calendar behavior remains unverified.

## Current Kennel lock and remaining findings (December 30)

After OIDC was merged and the compatible pnpm refresh was committed, OSV
Scanner 2.7.0 reported three moderate matches in the actual Kennel lock:
glob 10.5.0 GHSA-3g3m-2fjr-6pw4, minimatch 9.0.9 GHSA-c859-jr93-m5j4,
and minimatch 9.0.9 GHSA-g3hv-75wg-m249. Better Auth is no longer in the lock.
The three conditions involve canceled filesystem walks continuing, escaped
patterns matching incorrectly, and high CPU or memory use for particular
attacker-supplied patterns. OSV's ratings do not establish exploitability in
Study. No direct Study import of glob or minimatch was found. In the inspected
dependencies, Sucrase's glob call is in its CLI and the gaxios runtime does
not import rimraf; glob does set the minimatch optimization level involved in
one advisory. These observations do not prove every possible execution path or
what a deployed artifact contains.

The common affected package paths are Tailwind -> Sucrase 3.35.0 -> glob 10,
and Google libraries -> gaxios 7.1.3 -> rimraf 5 -> glob 10. A disposable
pnpm lock-only refresh of Sucrase to 3.35.1 and gaxios to 7.3.1 removes both
paths and reduces the OSV result from three matches to zero. Sucrase 3.35.1
uses tinyglobby instead of glob; gaxios 7.3.1 no longer depends on rimraf.
These are within existing parent version ranges; the prototype did not change
the project manifest, Prisma version, build-script policy, or release-age
exceptions. No override was required. The prototype's frozen install, 201
unit tests, 12 integration tests, typecheck and placeholder production build
passed. Tests mock Google Calendar, so real Calendar behavior, the Linux Nix
package, and Forgejo checks remain to be verified. This is a candidate for the
lead's decision, not an applied change or a risk acceptance.

For comparison, a disposable update of both direct Google libraries to
google-auth-library 11.4.1 and googleapis 191.0.0 plus Sucrase also yielded
zero matches and passed the same automated checks, but changes major versions.
The smaller compatible lock refresh should be considered first. Previous
snapshots below are historical and do not describe the current Kennel lock.

## Remaining glob/minimatch findings after compatible refresh (December 29)

Main commit `e93531b` has been merged into Kennel. Fresh OSV Scanner 2.7.0
results: 19 matches and 19 IDs in main's actual npm lock; 19 in the disposable
combined pnpm prototype; and 95 matches / 93 IDs in the actual stale Kennel
pnpm lock, which does not yet match its manifest. The pnpm prototype inherited
three unapproved PostHog age exceptions in its disposable directory. Semgrep
and PostHog age were not checked at the lead's direction. None of the scans
establishes what is deployed or whether an advisory is exploitable here.

The three non-Better-Auth matches are all scanner-rated moderate: glob 10.5.0
[GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4),
minimatch 9.0.9 [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4),
and minimatch 9.0.9 [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249).
Their preconditions concern canceled walks, escaped literals and adversarial
patterns respectively. The installed glob sets optimization level 2, but no
attacker-controlled pattern path has been established. Production npm paths
include Tailwind -> Sucrase -> glob and Google libraries -> gaxios -> rimraf
-> glob. Sucrase's observed glob call is in its CLI, and inspected gaxios
runtime source did not import rimraf. These observations do not prove deployed
artifact contents or eliminate all possible paths.

An npm-only prototype resolved Sucrase 3.35.1, google-auth-library 11.4.1,
and googleapis 191.0.0; the first no longer depends on glob and the Google
transport no longer depends on rimraf. Together the candidate eliminated glob
10 and minimatch 9, reducing OSV from 19 to 16 matches with none added. A
separate googleapis-only prototype kept the project's direct Google Auth 10
and its gaxios 7/glob path, as well as nested newer Google packages, showing
that both direct dependencies need review. All 16 remaining matches concern Better Auth or its `defu`/`kysely` dependencies.
Clean npm installation, 157 unit and seven integration tests, route type
generation, TypeScript and a production build passed in the prototype. Real
Calendar OAuth, token refresh, event operations, deployed artifacts, Forgejo
and the eventual pnpm lock remain unverified; the Google upgrades are major
versions and require an explicit lead decision. See the living plan for
separate-versus-combined PR options. The [Sucrase changelog](https://github.com/alangpierce/sucrase/blob/main/CHANGELOG.md)
confirms its 3.35.1 transition to tinyglobby. Better Auth is a separate
package and remains its own investigation.

## Fresh scans after Vite/Vitest merge (December 29)

### Non-authentication PR scope research after Undici/parse5 merge

`3493f87` is integrated into Kennel; the real pnpm lock is still the earlier
snapshot and must be refreshed under the existing policy. The final merged npm
lock is byte-identical to the previously scanned Undici/parse5 candidate.

In independent disposable npm and pnpm copies, refreshing compatible versions
of glob, minimatch, picomatch, micromatch, YAML, postcss-selector-parser,
source-map-js, semver, fflate and Babel runtime reduced each snapshot from 31
to 19 package/advisory matches, or 30 to 19 distinct IDs. Neither gained a new
advisory ID. The affected glob advisory remains associated with the newer
version and thus appears as a new package/version match; it is not a new
advisory. The npm prototype passed a clean install, 157 unit tests, seven
integration tests, route type generation, TypeScript and a production build.
The pnpm copy inherited three unapproved PostHog release-age exceptions from
earlier research; they are not in the project. These are
prototypes, not actual merged locks, deployed results, or CI checks.

The remaining 19 matches consist of 14 Better Auth, two Better Auth transitives
(`defu` and `kysely`), one glob and two minimatch. In the observed lock,
sucrase requests glob 10, gaxios uses rimraf which also requests glob 10, and
glob 10 requests minimatch 9. Current OSV entries for these remaining three
list fixes only in newer major lines. Investigate applicability and possible
parent updates before proposing overrides or major upgrades. A single PR for
the compatible non-authentication refresh appears reasonable; it does not
complete these three remaining findings. Keep the authentication library and its
transitives in the separately planned Better Auth investigation, unless the
lead decides otherwise. The lead chose the single compatible refresh PR; it is
implemented on `refresh-remaining-security-lock` but has not yet merged.
The exact npm lock scans at 19 matches, with no new advisory IDs, and clean
installation, the full unit and integration suites, typechecking, production
build and standalone smoke checks passed. See the living plan for the chosen
scope, remaining investigation and outstanding CI/deployment verification.

Main `2d498aa` is integrated into the Kennel branch. Semgrep 1.180.0 scanned
147 tracked source files with the shared auto configuration and reported zero
findings and zero parsing errors. OSV Scanner 2.7.0's current results are:

| Lockfile | Matches | Distinct advisory IDs | Interpretation |
| --- | ---: | ---: | --- |
| Actual Kennel `pnpm-lock.yaml` | 95 | 93 | Stale: it still pins the pre-PostHog and pre-Vite packages and does not match the current manifest. A frozen install fails. |
| Merged main npm lock | 40 | 39 | Actual current main npm lock; not proof of what is deployed. |
| Disposable combined pnpm lock | 40 | 39 | Provisional resolution of current manifest and approved updates; it inherits three temporary, unapproved PostHog release-age exceptions in the research directory only. Recreate and scan the project lock after the age window. |

The projected pnpm results include two critical, 20 high, 16 moderate, and two
low scanner-rated package/advisory matches. These are advisory severities, not
confirmed project-specific risk or exploitation. Current npm has two critical,
19 high, 17 moderate, and two low; both locks contain 39 IDs, but one advisory
is different because their dependency graphs differ.

| Remaining group | Count in projected pnpm | Context and next investigation |
| --- | ---: | --- |
| Better Auth 1.5.6 | 14 | Two critical-rated findings require Magic Link or the OAuth-provider/MCP plugin; neither is configured in the checked-in Study auth setup. Other findings have separate conditions; generic OAuth and cookie-backed state are used. Continue the separately planned update-versus-replace investigation and check each condition and deployment; absence of those two plugins is not a blanket clearance. |
| Undici 7.29.1 and parse5 8.0.1 | 9 | Eight Undici advisories and one parse5 advisory occur via jsdom/Vitest in the investigated graph. Better Auth also has a Vitest dependency path; the deployed artifact is not verified. A disposable targeted npm lock refresh selected Undici 7.30.5, parse5 8.1.1, and entities 9.0.0; npm matches fell 40 to 31 with no additions. A separate pnpm prototype also fell 40 to 31. The lead approved a separate focused PR for this refresh; the pnpm prototype inherited the same temporary PostHog exceptions, which remain unapproved. Verify compatibility, policy, tests, and release ages for the actual PR. |
| glob, minimatch, picomatch, micromatch | 7 | Pattern-processing and command-execution advisories have specific input or execution conditions. Check whether untrusted patterns reach affected runtime paths. Some fixes need parent or major-version changes; do not infer exploitation solely from their presence. |
| PostCSS selector parser and Babel runtime | 4 | Mostly build or formatting paths; verify untrusted input and runtime use. Patched versions exist, subject to dependency constraints. |
| YAML | 2 | Same advisory appears for two versions. Assess whether untrusted YAML is parsed and whether parent packages admit fixed releases. |
| Better Auth transitives defu and Kysely | 2 | One match each. Investigate with the separate Better Auth work and check whether the affected operations receive untrusted input. |
| fflate and source-map-js | 2 | One match each in projected pnpm. Verify actual input paths and compatible parent updates. The actual npm graph instead reports one semver advisory in place of source-map-js. |

The approved `refresh-undici-parse5-security` branch now contains the npm
lock change. Its exact lock scans at 31 matches (30 IDs), with no new matches.
A clean install, 157 unit tests, seven integration tests, typecheck, production
build, and standalone smoke checks passed; the x86-64 Linux Nix package also
built under Docker emulation with sandboxing and syscall filtering disabled.
The existing Prisma OpenSSL-detection warning persisted. Forgejo and deployed
runtime checks remain outstanding; the branch has not yet merged.

The clean Undici/parse5 refresh branch also reports a production npm dependency
path `better-auth -> vitest -> jsdom -> undici/parse5` with `npm ls --omit=dev`.
Although Vitest and jsdom are normally test tooling, their presence through a
production dependency means they should not be dismissed as development-only;
the deployed artifact and whether this code is exercised remain unverified.

The npm and pnpm projected package graphs are not identical. None of these
local scans verifies the deployed artifact, external auth configuration, live
traffic or Forgejo. Do not add policy exceptions or implement a dependency
update without the lead's decision.

## PostHog merge: preliminary scan and pending lock

### Remaining issues and candidate fixes (December 28)

**Progress:** the indirect dependency refresh was merged as `89f7307`. The
lead approved a focused Vite/Vitest update, now implemented on a separate
branch. Its actual npm lock reduced matches from 50 to 40, with no new
matches; a disposable combined pnpm prototype reduced matches from 49 to 40.
Both pnpm numbers are provisional: the prototypes inherited three temporary
PostHog release-age exceptions that were not approved for the project. A real
combined pnpm lock must be regenerated and scanned once those releases age.
The Vite/Vitest branch passed clean installation, 157 unit and seven
integration tests, typechecking, and the production build; Forgejo and actual
runtime behavior still require verification.

The 67 provisional pnpm matches carry scanner-reported severities of four
critical, 31 high, 28 moderate and four low. These ratings describe the
advisories, not confirmed Study exposure. The four critical matches are two
Better Auth plugin-related advisories, a Vite development-server advisory and
a Windows-specific cross-spawn advisory. Study uses generic OAuth rather than
the two Better Auth plugins, Next rather than a documented Vite development
server, and Linux/WSL for the selected development path; deployed behavior
and all prerequisites remain unverified. See the links and detailed
applicability notes below.

| Candidate | Evidence and open questions |
| --- | --- |
| Indirect dependency refresh | A targeted, disposable npm lock update of `brace-expansion`, `minimatch`, `cross-spawn`, and `qs` changed 14 package entries and reduced npm OSV matches from 78 to 50. An analogous pnpm prototype fell from 67 to 49. Both retained two `minimatch` findings that apply to both old and new versions; those appear as removed and added package/version matches, not new advisory IDs. No new advisory IDs were reported. The npm prototype passed a clean install, 157 unit tests and seven integration tests. It does not establish compatibility for production, pnpm/Nix, or other platforms. Review whether this is one coherent lockfile PR and verify all systems and actual checks. The pnpm experiment inherited the three PostHog exceptions in its disposable starting copy; none are approved for the project. |
| Vite and Vitest | A separate npm lock prototype selected Vite 8.4.6 and Vitest 4.1.12 and reduced the npm scan from 78 to 68 matches: seven Vite, two Vitest mocker and one source-map-js. No new package/advisory matches appeared. npm 10 failed while resolving this update; a prototype lock generated with npm 11 did install under npm 10, but changing the project's package manager has not been proposed. The update also changed Rolldown and related dependencies. A clean npm 10 install and all 157 unit and seven integration tests passed with Node 22 in the prototype; validate pnpm policy, Nix, build, and supported systems before proposing a PR. |
| Better Auth | Fourteen matches remain, including two critical plugin-dependent advisories and other high-rated issues. Generic OAuth and cookie-backed state are configured; absence of particular plugins is not proof every advisory is inapplicable. Keep the separately planned update-versus-replace investigation, and assess each feature and migration compatibility before a decision. |
| Other families | Undici (eight), glob tooling, `qs`, styling parsers, `fflate` and others require individual runtime-path and input-condition checks. Some fixes are available only through parent dependency changes or a different major version. Do not add blanket scanner exceptions or infer production exposure solely from an installed package. |

These experiments do not update the actual project lock. Compare them with a
fresh scan after PostHog clears pnpm's release-age check; advisory data and
versions may change. Project-owned Forgejo CI and the running production
artifact remain separate verification gaps.

The merged main requires `posthog-js` `^1.467.14`. Pnpm's release-age policy
currently considers that release and two PostHog dependencies too new. A
**disposable prototype only** included three automatic release-age exceptions
to scan a resolved 1.467.14 lock. The lead chose to wait for the releases to
meet the policy instead of retaining exceptions. After approximately 15:26
Eastern on December 29, refresh and scan the actual lock and verify a frozen
install. OSV reported 67 package/advisory matches
(66 distinct IDs), down from 95: 23 DOMPurify, three protobufjs and two
OpenTelemetry matches were removed, and none added. Better Auth is the largest
remaining family at 14. This prototype is not the project lock and its policy
exceptions have not been accepted. The real project lock still needs a refresh
following the lead's decision. Semgrep auto on the merged source reported zero
findings and zero parse errors. Neither local scan verifies Forgejo or the
deployed artifact.

## Refresh after the Axios merge

The Axios PR is now merged into `main` and integrated into the Kennel branch.
On December 28, OSV Scanner 2.7.0 scanned the refreshed pnpm lock and found
**95 package/advisory matches, representing 93 distinct IDs**, down from 133.
The 38 removed matches were 35 Axios, two form-data, and one follow-redirects;
no package/version/advisory matches were added in this comparison. Semgrep
1.180.0 ran the shared auto configuration on a clean tracked snapshot and
reported **zero findings and zero parsing errors**. These are local checks;
the shared Forgejo workflow and deployed production artifact remain unverified.

The largest remaining groups are DOMPurify (23), Better Auth (14),
brace-expansion (8), undici (8), Vite (7), minimatch (5), and qs (4).
The installed dependency graph connects DOMPurify, protobufjs and both
reported OpenTelemetry versions to `posthog-js`; the PostHog prototype below
suggests a focused update could remove 28 matches but does not establish
compatibility or whether the current release-age policy would permit it.
Better Auth remains a separate lead-directed investigation. Undici enters
through jsdom/Vitest in the current install; a dependency path through Better
Auth exists, so do not infer deployed exposure or absence from this alone.
Individual scanner matches are not equivalent to confirmed exploitable bugs.

The lead selected a focused PostHog browser investigation. A new disposable
prototype on the refreshed pnpm lock selected `posthog-js` 1.467.13 without
adding any release-age exceptions. Its scan reported 67 matches: the 23
DOMPurify, three protobufjs and two OpenTelemetry matches disappeared, with
no added matches. This is a lockfile experiment, not an approved or merged
update. Check its behavior, actual npm-based main lockfile, and the release
policy again before any implementation decision; the hosted PostHog feature
configuration and deployed artifact are still unknown. Route type generation,
TypeScript and 16 selected group tests passed in the prototype. Those tests
mock PostHog, so they do not establish that analytics events reach PostHog or
that all runtime behavior is compatible.
The assessment below is historical where it refers to Axios, form-data or
follow-redirects in the pre-upgrade lock.

## Refresh after Railway cleanup and focused fixes

The refreshed integrated lock reported 133 OSV matches. Railway cleanup
removed four Semgrep findings; changing the fixed-selector test helper and
making the existing Calendar tag-length requirement explicit removed the
other two. Escaping two privacy-page headings removed the partial-parsing
warning without changing the displayed text. The final Semgrep auto scan
reported zero findings and zero parsing warnings. The Calendar change passed
a compatibility test using a fixture produced before the explicit option and
tests for invalid credentials. The full suite passed 162 unit and seven
integration tests; typecheck and production build also passed.

The lead selected Axios as the next separate focused PR. In a disposable pnpm
lock prototype, Axios 1.23.0 reduced the 133 OSV matches to 95, removing 35
Axios, two form-data and one follow-redirects matches with no new matches.
An independent PostHog prototype reduced the count to 105, but automatically
added three release-age exceptions to its disposable workspace configuration;
neither that upgrade nor those exceptions are approved. Both results are
scanner comparisons, not proofs about production or shipped changes.

## Refresh after the Hono 5 merge

On December 28, OSV Scanner 2.7.0 scanned a clean snapshot of the integrated
pnpm lock against the current service. It reported **133 package/version
matches**, representing 131 advisory IDs across 27 package/version combinations.
Compared with the 148-match baseline below, all 15 removed matches were for
Hono and there were no newly reported matches. This is a lockfile comparison,
not a finding that the remaining matches are exploitable or that production
already runs Hono 5. The inventory below preserves the original scan so its
initial applicability assessments remain traceable; the Hono entries are
historical for the integrated lock.

After the lead explicitly authorized Semgrep's standard auto-configuration
and possible telemetry, Semgrep 1.180.0 scanned an isolated snapshot with the
shared workflow's `--config auto --error --exclude .forgejo` settings. It
reported the **same six blocking findings** as the baseline: four mutable
action references, one test regular expression and one Calendar security
finding. No new findings appeared. Semgrep also reported the same partial
parsing warning on the privacy page, so the scan is not proof that every part
of that file was checked. Actual Forgejo shared checks still need to run.

The inventory below reviews the earlier local shared-check run recorded on
December 28, using the pre-Hono Kennel lockfile. It is not a scan of the
deployed production artifact, and it is not evidence of exploitation. All 148
reported package/version matches also appeared in the pre-Hono `main` npm
lock; all 133 remaining matches also appeared in the post-Hono npm scan. The scanner
reported 148 matches (146 distinct IDs) across 28 package/version combinations
representing 26 distinct package names. CVSS
scores below are scanner-reported advisory severity, not a project-specific
risk rating; the advisory database can change between runs.

## Findings to discuss first

1. **High review priority, exposure unconfirmed - Hono.** Study's checked-in
   API uses Hono 4.12.33; the Calendar subrouter registers wildcard session and
   origin middleware. [GHSA-h7mg-cq63-vhpq](https://github.com/advisories/GHSA-h7mg-cq63-vhpq)
   affects the locked version and concerns some wildcard middleware route sets.
   A closer comparison narrows the concern: the first scenario in the advisory
   was introduced in 4.13.0, later than Study's 4.12.33; the second requires a
   particular wildcard route shape not found in the checked-in routes; and the
   third concerns requests reaching a not-found handler without wildcard
   middleware. This does not prove all request paths or deployed behavior are
   safe. The advisory lists 4.13.16 as a fix for this finding, not necessarily
   for all 15 Hono matches. See the focused Hono investigation below.
1. **High review priority, scope unresolved - Better Auth.** The project uses
   generic OAuth and cookie-backed state. The 14 matches need feature-by-feature
   review. Two critical-scored findings have documented prerequisites not seen
   in the checked-in plugin configuration: [GHSA-965c-763c-88jm](https://github.com/advisories/GHSA-965c-763c-88jm)
   requires Magic Link, and [GHSA-pw9m-5jxm-xr6h](https://github.com/advisories/GHSA-pw9m-5jxm-xr6h)
   concerns enabled OIDC-provider or MCP plugins. The repository configuration
   alone does not verify the running deployment or rule out every other finding.
   For [GHSA-wxw3-q3m9-c3jr](https://github.com/advisories/GHSA-wxw3-q3m9-c3jr),
   the checked-in generic OAuth configuration specifies PKCE; verify the actual
   provider behavior before deciding applicability. No upgrade or replacement is
   approved by this review.
1. **Critical advisory, deployment condition not established - Vite.**
   [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)
   concerns a Vite development server deliberately exposed to a network. Study
   runs Next for its app and uses Vite through Vitest; the checked-in scripts do
   not establish such an exposed Vite server. The clean-install production graph
   query did not return Vite; that does not prove the deployed artifact's content.
   Avoid exposing an affected Vite dev server while investigating.
1. **Critical advisory, Windows-specific - cross-spawn.**
   [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
   concerns Windows batch-file execution. The selected workflow uses WSL2 for
   Windows and Linux for deployment, but any native Windows tool use and all
   affected dependency paths still need review. A production-graph query returned
   cross-spawn through other packages; it does not prove that affected code runs.
1. **Critical advisory, applicability unconfirmed - form-data.** The production
   dependency graph contains form-data 4.0.1 through Axios. Study's direct Axios
   use observed in the repository is a fixed course-list GET, not multipart
   submission. [GHSA-fjxv-7rqg-78g4](https://github.com/advisories/GHSA-fjxv-7rqg-78g4)
   has additional preconditions; other transitive use and the deployed artifact
   have not been fully verified. A package match alone is not proof of exposure.
1. **Other production-graph matches need review.** Axios is directly used for
   course data; DOMPurify and fflate appear through PostHog; and other packages
   appear through authentication, Google APIs, styling, and telemetry. The
   installed PostHog package contains code that uses DOMPurify to sanitize
   product-tour content before rendering HTML. The installed loader obtains
   the product-tour extension externally when enabled by remote configuration;
   whether the feature is enabled and which sanitizer version that extension
   serves have not been checked. A package in the production
   dependency graph is not necessarily in the shipped bundle or exercised by
   the app. Each advisory's conditions still matter.

## Focused Hono update investigation

On December 28, the [Hono maintainers' support policy](https://github.com/honojs/hono/issues/5707)
says Hono 4 gets only security fixes through the end of April 2027 and
recommends moving to Hono 5. The [npm version listing](https://www.npmjs.com/package/hono?activeTab=versions)
listed 4.13.28 under `latest-4` and 5.0.6 under `latest`. Study's `^4.12.33`
range does not include Hono 5. These versions and advisory status need to be
rechecked at implementation time.

All 15 Hono matches in the recorded scan list a fixed 4.x version no later
than 4.13.26 in their recorded affected ranges, so both candidates are outside
those particular recorded ranges. This is not a fresh scan and does not rule
out newer advisories or issues in other dependencies.

| Option | Benefits | Costs and unknowns |
| --- | --- | --- |
| Hono 5 in one focused update | Current major and the longer-lived direction; avoids scheduling two immediate upgrades. | Major-version behavioral changes need review and complete tests. The v5 migration guide linked by the maintainers did not contain a v4-to-v5 section when checked; inspect release notes and test the actual API. |
| Latest supported Hono 4 first | Smaller major-version step with a maintained security-fix line. | Support ends in April 2027, so a v5 migration must follow; it is still an update to a later minor version and needs testing. |

The [Hono 5 release notes](https://github.com/honojs/hono/releases/tag/v5.0.0)
identify several relevant changes. Hono is ESM-only and requires Node 22.12 or
newer; Study declares Node 24 and ESM, and already uses TypeScript's `Bundler`
module resolution. Platform adapters moved to separate packages, but Study's
Next route directly calls `api.fetch()` and does not import `hono/vercel`.
Hono 5 changes wildcard routing and the handling of non-serializable JSON
responses, among other behavior; Study uses wildcard Calendar middleware and
`context.json()`, so those paths deserve regression tests even though the
initial comparison passed. The release also changes Hono signed cookies; no
direct Hono cookie-helper use was found, but do not infer anything about Better
Auth cookies from that observation.

**Local comparison:** isolated copies of the clean pnpm prototype were supplied
published Hono 4.13.28 or 5.0.6 without changing Study's working tree or lockfile.
Using Node 24.22.3, TypeScript passed in each copy. The same 26 existing selected
API, profile, and Calendar-validation tests passed on both. Nine additional
temporary tests exercised the real mounted Calendar API with session and
eligibility services mocked: six unauthenticated endpoints, ineligible and
unavailable eligibility, and same-origin versus cross-origin writes; all passed
on both versions. The same 35 tests also passed with the existing 4.12.33
baseline. These are focused checks, not complete suites, a clean package
installation, integration tests, Next production build, browser sign-in, Calendar
relay, deployed behavior, or Forgejo CI. The temporary tests are research, not a
committed implementation. A first attempt used the host's unsupported Node 20
and had a jsdom startup error; rerunning under Node 24 resolved that error.

Before an actual PR: choose the major version; base the focused branch on the
appropriate merged npm-based main; update its lockfile; add durable tests for
session, eligibility and origin handling and representative routes; run the
full unit and integration suites, typecheck, build and actual Forgejo checks;
verify sign-in, group and Calendar flows; and re-scan the resulting lockfile.
The pending Kennel/pnpm branch must then be rebased and its pnpm lockfile and
Nix dependency hash regenerated and reverified. A successful Hono update does
not clear the other package or Semgrep findings.

## Other package families: applicability review

These are initial assessments for all remaining package families in the scan.
They identify the relevant Study path and missing evidence; they are not
individual approvals to ignore the listed advisory IDs. The full inventory
below provides the individual links and scanner-reported fixes.

| Package family | Study context and remaining applicability question |
| --- | --- |
| Axios, follow-redirects, form-data | The only direct Axios call found fetches the fixed ScottyLabs course list from profile UI code. The advisories cover different request, proxy, upload, redirect and configuration paths; check the shipped client/server usage and each applicable prerequisite. Axios's transitive dependencies are not proven unused elsewhere. |
| DOMPurify | The installed PostHog product-tour implementation sanitizes configured tour HTML and inserts the result into the page. The tour extension can be loaded externally when remote configuration enables it, so the locked version does not establish the version in the served extension. Study initializes PostHog when a key is set, but whether tours are enabled, who controls their content and which advisory-specific modes are used remain unknown. Many of the 23 findings depend on particular sanitizer options or insertion contexts; do not treat the entire set as either exposed or safe. |
| fflate | Comes through PostHog; the reported problem concerns processing a malformed ZIP archive. Establish whether any running PostHog feature decompresses untrusted ZIP files. |
| OpenTelemetry core and protobufjs | Present through telemetry dependencies. The former concerns extraction of incoming baggage headers; the latter has three distinct decoding, schema-parsing and conversion conditions. Establish whether Study initializes the relevant telemetry code and accepts those inputs. The same OpenTelemetry advisory appears for two installed versions. |
| qs | The Google API client used by Calendar depends on `qs`. Its installed `apirequest` module serializes parameters with `arrayFormat: 'repeat'`; two findings specifically require comma-formatted arrays and a third requires comma parsing. That observed path does not meet those stated options, but other paths, the fourth finding, and deployment remain unverified. |
| Better Auth's defu and Kysely | Both occur through Better Auth. The defu finding depends on untrusted input reaching a particular defaults merge; the Kysely finding depends on dynamic JSON path keys. No direct Study imports were found, but Better Auth's runtime use has not been ruled out. Include them in the separate authentication investigation. |
| Babel runtime | Present through UI dependencies; the advisory concerns a particular generated regular-expression transformation. Determine whether affected generated code handles untrusted input in the shipped bundle. |
| brace-expansion, glob, micromatch, minimatch, picomatch | Glob tooling is present in the production dependency graph, but the findings require particular patterns, filesystem processing or CLI usage. No direct application imports were found. Trace runtime consumers and whether untrusted users can supply patterns before classifying exposure. |
| PostCSS selector parser, source-map-js, YAML | Present through styling or configuration dependencies. Findings concern specially formed selectors, source maps, or YAML. No direct application imports were found; determine whether untrusted input reaches a running parser, rather than only project-owned build inputs. |
| cross-spawn | Three advisories concern different Windows process-launch cases. WSL2 executes Linux tools, but native Windows uses and production dependency paths remain to be verified. |
| Vitest mocker, Vite, parse5, undici | Not returned by the local production-graph query; deployed artifact is unverified. Vitest and Vite serve test/development tooling, and parse5 and undici are also in the development graph. Their advisories have separate conditions involving mock registration, dev-server exposure, HTML parsing, or particular HTTP-client features; check developer exposure and any shipped copy before exception decisions. |

**Limit:** checked-in source and a dependency graph cannot answer hosted
PostHog configuration, all transitive call sites, deployed artifact contents,
proxy behavior, or live traffic. These are explicitly unresolved, not findings
of exploitation. The scanner database and a newly generated lockfile can also
change the inventory, so re-run the checks before a PR decision.

### Closer review of the largest two sets

The only direct Axios call found is a fixed-URL GET. It supplies no Axios
configuration, form data, or user-selected URL. The following groups cover all
35 Axios IDs in the recorded scan, but these source observations do **not**
establish that a transitive Axios instance is unused or safe:

| Advisory IDs (prefix each with `GHSA-`) | Conditions to investigate |
| --- | --- |
| 35jp-ww65-95wh, 3g43-6gmg-66jw, 3w6x-2g7m-8v23, 43fc-jf86-j433, 6746-99mh-37fc, 6chq-wfr3-2hj9, 7q8q-rj6j-mhjq, 898c-q2cr-xwhg, 9fr6-4gfg-395g, j8rh-479h-cp32, mmx7-hfxf-jppx, pf86-5x62-jrwf, q8qp-cvcw-x6jj, vh66-26gq-q6x8, w9j2-pvgh-6h63, xx6v-rp6x-q39c | Prototype-pollution or polluted-configuration cases. Establish whether attacker-controlled data can affect the relevant configuration or object prototype in the actual runtime. Some cases also require a particular adapter, interceptor, header or other option. |
| 3p68-rc4w-qgx5, fvcv-3m26-pcqx, j5f8-grm9-p9fc, m7pr-hjqh-92cm, p92q-9vqr-4j8v, pmwg-cvhr-8vh7 | Proxy, redirect, or related server-side request conditions. The direct course-list call specifies none of these options; proxy configuration and other callers remain unverified. |
| 42h9-826w-cgv3, 445q-vr5w-6q77, 5c9x-8gcm-mpgx, 62hf-57xw-28j9, jqh4-m9w3-8hp9, pmv8-rq9r-6j72 | Form conversion, multipart data, or streamed upload conditions; the observed direct call is a GET without an upload. Check other callers. |
| 26pv-57r2-4g6r, 4hjh-wcwx-xvwj, jr5f-v2jv-69x6, xhjh-pmcv-23jw | Particular URL construction or scheme conditions; the observed direct call uses a fixed HTTPS URL. Check other callers and request construction. |
| 777c-7fjr-54vf, vf2m-468p-8v99 | Particular adapter and explicitly configured size-limit conditions; no such limit or adapter is configured at the direct call site. Check transitive callers. |
| hfxv-24rg-xrqf | Cookie-name regular expression conditions; check whether the relevant configurable name can be influenced in any caller. |

For DOMPurify, the checked-in installed PostHog product-tour helper passes
`ADD_TAGS` and `ADD_ATTR` **arrays**. The following groups cover all 23 IDs;
other PostHog code, remotely served extensions and configurations still require
verification:

| Advisory IDs (prefix each with `GHSA-`) | Conditions to investigate |
| --- | --- |
| 55q2-fjhq-7xh7, 6688-9rhm-gjv2, hpcv-96wg-7vj8, mrv2-3pqr-j5jr, r47g-fvhr-h676, rp9w-3fw7-7cwq, x4vx-rjvf-j5p4 | `IN_PLACE` sanitization and the particular DOM or hook conditions in each advisory. The observed tour helper does not set `IN_PLACE`. |
| crv5-9vww-q3g8, gvmj-g25r-r7wr, hrxw-jjj6-2g2j, qm7q-q8h9-jg8q | `SAFE_FOR_TEMPLATES` and particular output or reparse conditions; not configured in the observed helper. |
| 39q2-94rc-95cp, h7mw-gpvr-xq4m | Function-form `ADD_TAGS` and forbidden-tag interactions; the observed helper supplies an array. |
| 76mc-f452-cxcm, cmwh-pvxp-8882 | Specific sanitizer hooks or persistent `setConfig()` state. Neither is configured in the observed helper; check other callers and global state. |
| c2j3-45gr-mqc4, v9jr-rg53-9pgp | Particular custom-element handling; not configured in the observed helper. |
| c6gr-qvv4-5v3f, cj63-jhhr-wcxv, cjmm-f4jc-qw8r, h8r8-wccr-v5f2, v2wj-7wpq-c8vv, vxr8-fq34-vvx9 | Separate XML parsing, polluted profile, function-form attribute, special reparse-context, or Trusted Types conditions. Review each actual rendering path and configuration before deciding applicability. |

The full inventory below links each complete advisory ID. Grouping conditions
does not mean the advisories within a group have identical prerequisites.

## Better Auth: initial advisory-by-advisory review

The checked-in `src/lib/auth.ts` enables `genericOAuth` with Keycloak, PKCE,
cookie-backed state, Prisma, and Next cookies. It does not explicitly enable
email/password, Magic Link, email OTP, the OAuth provider, legacy OIDC provider,
MCP, organization, phone, device authorization, anonymous, admin, SCIM, or a
secondary session store. These observations are about this source configuration;
confirm defaults, effective runtime configuration, account data, and the deployed
revision before making an exception. "Not observed" is not a production proof.

| Advisory | Initial assessment from the stated prerequisites |
| --- | --- |
| [GHSA-2vg6-77g8-24mp](https://osv.dev/GHSA-2vg6-77g8-24mp) | Requires secondary storage and specified deletion plugins; neither is explicitly configured. |
| [GHSA-392p-2q2v-4372](https://osv.dev/GHSA-392p-2q2v-4372) | Concerns the app acting as an OAuth provider; that provider is not explicitly enabled. |
| [GHSA-7w99-5wm4-3g79](https://osv.dev/GHSA-7w99-5wm4-3g79) | Concerns OAuth-provider or legacy provider token endpoints; those plugins are not explicitly enabled. |
| [GHSA-86j7-9j95-vpqj](https://osv.dev/GHSA-86j7-9j95-vpqj) | Requires legacy OIDC-provider or MCP and a particular consent page; not observed in this configuration. |
| [GHSA-965c-763c-88jm](https://osv.dev/GHSA-965c-763c-88jm) | Requires Magic Link with OAuth; Magic Link is not explicitly enabled. |
| [GHSA-9h47-pqcx-hjr4](https://osv.dev/GHSA-9h47-pqcx-hjr4) | Concerns legacy OIDC-provider or MCP configuration; those plugins are not explicitly enabled. |
| [GHSA-fmh4-wcc4-5jm3](https://osv.dev/GHSA-fmh4-wcc4-5jm3) | Requires the organization plugin and additional conditions; not observed. |
| [GHSA-g38m-r43w-p2q7](https://osv.dev/GHSA-g38m-r43w-p2q7) | Requires enabled email/password registration with OAuth and other conditions; email/password is not explicitly enabled. Verify the library default and deployment. |
| [GHSA-pw9m-5jxm-xr6h](https://osv.dev/GHSA-pw9m-5jxm-xr6h) | Requires legacy OIDC-provider or MCP; those plugins are not explicitly enabled. |
| [GHSA-q747-mqgr-4gh7](https://osv.dev/GHSA-q747-mqgr-4gh7) | Requires the phone-number plugin; not observed. |
| [GHSA-q84f-53jg-9ppm](https://osv.dev/GHSA-q84f-53jg-9ppm) | Requires device authorization; not observed. |
| [GHSA-qq9h-g4jm-xgf3](https://osv.dev/GHSA-qq9h-g4jm-xgf3) | Requires Magic Link or email OTP plus email/password registration; none is explicitly enabled. |
| [GHSA-r4xp-prcw-77qf](https://osv.dev/GHSA-r4xp-prcw-77qf) | Requires the OAuth Proxy plugin; not explicitly enabled. Ricochet is a separate relay and is not evidence that this plugin is enabled. |
| [GHSA-wxw3-q3m9-c3jr](https://osv.dev/GHSA-wxw3-q3m9-c3jr) | Cookie-backed state is configured, but the advisory's affected generic-OAuth case requires PKCE to be absent or bypassed. The checked-in provider sets `pkce: true`; validate the effective implementation and provider before ruling it out. |

## Hono: initial advisory-by-advisory review

The checked-in API imports `Hono` and `hono/factory`; it mounts the Calendar
subrouter with `route()` and uses wildcard middleware inside that subrouter. It
does not directly import the separate helpers named below. A source search alone
cannot rule out transitive use or deployment differences.

| Advisory | Initial assessment from the stated prerequisites |
| --- | --- |
| [GHSA-3gg2-335m-rxc6](https://osv.dev/GHSA-3gg2-335m-rxc6) | Concerns Hono's CSS helper; no direct use found. |
| [GHSA-46wx-v44x-9hh2](https://osv.dev/GHSA-46wx-v44x-9hh2) | Concerns Hono `csrf()` middleware; no direct use found. Study has its own Calendar origin check. |
| [GHSA-4h7h-rv7c-7m2v](https://osv.dev/GHSA-4h7h-rv7c-7m2v) | Concerns multipart form validation via Hono validator; no direct use found. |
| [GHSA-4m76-xfj5-7975](https://osv.dev/GHSA-4m76-xfj5-7975) | Concerns `mount()`; the checked-in API uses `route()`, not an observed direct `mount()` call. |
| [GHSA-54fx-42gc-7vw4](https://osv.dev/GHSA-54fx-42gc-7vw4) | Concerns language middleware; no direct use found. |
| [GHSA-5r4p-p66f-jhc7](https://osv.dev/GHSA-5r4p-p66f-jhc7) | Concerns Hono's `serveStatic`; no direct use found. |
| [GHSA-79qm-7rj5-m7r9](https://osv.dev/GHSA-79qm-7rj5-m7r9) | Concerns Hono's proxy helper; no direct use found. |
| [GHSA-8j4g-w8fx-2239](https://osv.dev/GHSA-8j4g-w8fx-2239) | Concerns Hono CORS middleware; no direct use found. |
| [GHSA-crvj-82cr-hjcx](https://osv.dev/GHSA-crvj-82cr-hjcx) | Concerns query parsing and intermediary behavior. The API reads query parameters; check the actual Next, proxy and Hono request path before deciding applicability. |
| [GHSA-f23p-vx2j-j53r](https://osv.dev/GHSA-f23p-vx2j-j53r) | Concerns Hono JSX `memo()`; no direct use found. |
| [GHSA-fchq-xxfc-3c5m](https://osv.dev/GHSA-fchq-xxfc-3c5m) | Concerns the AWS Lambda adapter; the checked-in route uses Next's request handler instead. |
| [GHSA-g6gw-c38x-mqfc](https://osv.dev/GHSA-g6gw-c38x-mqfc) | Concerns `parseBody()`; no direct use found. |
| [GHSA-gqvv-2mrq-wpjv](https://osv.dev/GHSA-gqvv-2mrq-wpjv) | Concerns `toSSG()`; no direct use found. |
| [GHSA-h7mg-cq63-vhpq](https://osv.dev/GHSA-h7mg-cq63-vhpq) | The vulnerable version and wildcard-middleware pattern are present; verify the actual registered routes and deployed behavior with defensive tests. |
| [GHSA-hxh3-vqpv-xpqv](https://osv.dev/GHSA-hxh3-vqpv-xpqv) | Concerns Hono JSX boundaries; no direct use found. |

## Semgrep findings

- **Four workflow findings:** mutable `actions/checkout` tags in the existing
  `.github/workflows/test-and-deploy.yml`. A separate `remove-railway-workflow`
  branch now removes that file after the local and public consumer review.
  Private branch-protection and integration settings remain unverified; the
  current Kennel branch still contains the file until the cleanup is integrated.
- **One test finding:** a dynamically built regular expression in
  `src/app/(content)/feed/page.layout.test.tsx`. The helper escapes its selector
  and its observed caller passes a fixed selector in a test. This is not evidence
  of a user-controlled production path; deciding whether to change or annotate
  the test is separate from the migration.
- **One Calendar security finding:** Semgrep flags the decryption call in
  `src/server/calendar/security.ts`. The preceding code explicitly checks the
  expected 16-byte tag length. The scanner finding alone does not establish a
  missing check; retain a focused security review and tests before deciding
  whether an annotation or implementation change is appropriate.

## Full dependency inventory

The following table records every scanner match. **Unless covered by a specific
finding above, applicability is not individually assessed.** An empty fixed
version means the scanner did not provide one, not that no fix exists. The
production-graph note is based on `pnpm why --prod` from the clean local
installation, not a deployment scan or proof the code executes. The immediate
parent names are included for navigation; they are not complete dependency paths.

### `@babel/runtime` 7.26.0

Found in the local production dependency graph; immediate parent(s): @emotion/babel-plugin, @emotion/react, babel-plugin-macros, dom-helpers, react-select, react-transition-group.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-968p-4wvh-cqc8](https://osv.dev/GHSA-968p-4wvh-cqc8) | 6.2 | 7.26.10 | Babel has inefficient RegExp complexity in generated code with .replace when transpiling named capturing groups |

### `@opentelemetry/core` 2.2.0

Found in the local production dependency graph; immediate parent(s): @opentelemetry/exporter-logs-otlp-http, @opentelemetry/otlp-exporter-base, @opentelemetry/otlp-transformer, @opentelemetry/resources, @opentelemetry/sdk-logs, @opentelemetry/sdk-metrics, @opentelemetry/sdk-trace-base.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-8988-4f7v-96qf](https://osv.dev/GHSA-8988-4f7v-96qf) | 5.3 | 2.8.0 | OpenTelemetry Core: Unbounded memory allocation in W3C Baggage propagation |

### `@opentelemetry/core` 2.4.0

Found in the local production dependency graph; immediate parent(s): @opentelemetry/resources.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-8988-4f7v-96qf](https://osv.dev/GHSA-8988-4f7v-96qf) | 5.3 | 2.8.0 | OpenTelemetry Core: Unbounded memory allocation in W3C Baggage propagation |

### `@vitest/mocker` 4.1.11

Not returned by the local `pnpm why --prod` query; deployed-artifact presence remains unverified.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-qxg6-89mg-rqv8](https://osv.dev/GHSA-qxg6-89mg-rqv8) | 4.7 | 4.1.12 | Vitest: Code injection via unauthenticated manual mock registration |
| [GHSA-xp26-3454-mjgp](https://osv.dev/GHSA-xp26-3454-mjgp) | 5.9 | 4.1.12 | Vitest: Windows backslash traversal bypasses the @vitest/mocker redirect allowlist fix |

### `axios` 1.7.7

Found in the local production dependency graph; immediate parent(s): CMU study.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-26pv-57r2-4g6r](https://osv.dev/GHSA-26pv-57r2-4g6r) | 6.0 | 1.22.0 | Axios: allowAbsoluteUrls bypass can redirect requests from a slash-only baseURL |
| [GHSA-35jp-ww65-95wh](https://osv.dev/GHSA-35jp-ww65-95wh) | 8.7 | 1.16.0 | axios Vulnerable to Full Man-in-the-Middle via Prototype Pollution Gadget in `config.proxy` |
| [GHSA-3g43-6gmg-66jw](https://osv.dev/GHSA-3g43-6gmg-66jw) | 7.0 | 1.15.2 | axios Vulnerable to Credential Theft and Response Hijacking via Prototype Pollution Gadget in Config Merge |
| [GHSA-3p68-rc4w-qgx5](https://osv.dev/GHSA-3p68-rc4w-qgx5) | 6.3 | 1.15.0 | Axios has a NO_PROXY Hostname Normalization Bypass that Leads to SSRF |
| [GHSA-3w6x-2g7m-8v23](https://osv.dev/GHSA-3w6x-2g7m-8v23) | 6.5 | 1.15.2 | Axios: Invisible JSON Response Tampering via Prototype Pollution Gadget in `parseReviver` |
| [GHSA-42h9-826w-cgv3](https://osv.dev/GHSA-42h9-826w-cgv3) | 6.3 | 1.18.0 | Axios: Excessive recursion in formDataToJSON can cause denial of service |
| [GHSA-43fc-jf86-j433](https://osv.dev/GHSA-43fc-jf86-j433) | 7.5 | 1.13.5 | Axios is Vulnerable to Denial of Service via __proto__ Key in mergeConfig |
| [GHSA-445q-vr5w-6q77](https://osv.dev/GHSA-445q-vr5w-6q77) | 5.3 | 1.15.1 | Axios: CRLF Injection in multipart/form-data body via unsanitized blob.type in formDataToStream |
| [GHSA-4hjh-wcwx-xvwj](https://osv.dev/GHSA-4hjh-wcwx-xvwj) | 7.5 | 1.12.0 | Axios is vulnerable to DoS attack through lack of data size check |
| [GHSA-5c9x-8gcm-mpgx](https://osv.dev/GHSA-5c9x-8gcm-mpgx) | 5.3 | 1.15.1 | Axios' HTTP adapter-streamed uploads bypass maxBodyLength when maxRedirects: 0 |
| [GHSA-62hf-57xw-28j9](https://osv.dev/GHSA-62hf-57xw-28j9) | 7.5 | 1.15.1 | Axios: unbounded recursion in toFormData causes DoS via deeply nested request data |
| [GHSA-6746-99mh-37fc](https://osv.dev/GHSA-6746-99mh-37fc) | 8.2 | 1.21.0 | axios: Prototype-polluted unsubscribe causes an uncaught exception in fetch signal cleanup |
| [GHSA-6chq-wfr3-2hj9](https://osv.dev/GHSA-6chq-wfr3-2hj9) | 7.4 | 1.15.1 | Axios: Header Injection via Prototype Pollution |
| [GHSA-777c-7fjr-54vf](https://osv.dev/GHSA-777c-7fjr-54vf) | 7.5 | 1.16.0 | Allocation of Resources Without Limits or Throttling in Axios |
| [GHSA-7q8q-rj6j-mhjq](https://osv.dev/GHSA-7q8q-rj6j-mhjq) | 6.3 | 1.18.0 | Axios: Nested axios option objects can consume polluted prototype values |
| [GHSA-898c-q2cr-xwhg](https://osv.dev/GHSA-898c-q2cr-xwhg) | 4.8 | 1.16.0 | axios has DoS & Header Injection via Prototype Pollution Read-Side Gadgets in axios merge functions |
| [GHSA-9fr6-4gfg-395g](https://osv.dev/GHSA-9fr6-4gfg-395g) | 6.9 | 1.20.0 | Axios: Prototype-Pollution Gadget in the Default Instance Allows Inherited Object.prototype.method to Override HTTP Method |
| [GHSA-fvcv-3m26-pcqx](https://osv.dev/GHSA-fvcv-3m26-pcqx) | 4.8 | 1.15.0 | Axios has Unrestricted Cloud Metadata Exfiltration via Header Injection Chain |
| [GHSA-hfxv-24rg-xrqf](https://osv.dev/GHSA-hfxv-24rg-xrqf) | 7.5 | 1.16.0 | Axios: Regular Expression Denial of Service (ReDoS) via Cookie Name Injection |
| [GHSA-j5f8-grm9-p9fc](https://osv.dev/GHSA-j5f8-grm9-p9fc) | 7.5 | 1.16.0 | Axios: Proxy-Authorization header leaks to redirect target when proxy is re-evaluated to direct connection |
| [GHSA-j8rh-479h-cp32](https://osv.dev/GHSA-j8rh-479h-cp32) | 6.9 | 1.20.0 | Axios: Header Injection via Inherited headers After Minimal Interceptor |
| [GHSA-jqh4-m9w3-8hp9](https://osv.dev/GHSA-jqh4-m9w3-8hp9) | 6.3 | 1.18.0 | Axios: Fetch adapter `ReadableStream` uploads bypass `maxBodyLength` |
| [GHSA-jr5f-v2jv-69x6](https://osv.dev/GHSA-jr5f-v2jv-69x6) | 7.7 | 1.8.2 | axios Requests Vulnerable To Possible SSRF and Credential Leakage via Absolute URL |
| [GHSA-m7pr-hjqh-92cm](https://osv.dev/GHSA-m7pr-hjqh-92cm) | 6.8 | 1.15.1 | Axios: no_proxy bypass via IP alias allows SSRF |
| [GHSA-mmx7-hfxf-jppx](https://osv.dev/GHSA-mmx7-hfxf-jppx) | 6.3 | 1.18.0 | Axios: Prototype pollution gadgets can alter axios request construction |
| [GHSA-p92q-9vqr-4j8v](https://osv.dev/GHSA-p92q-9vqr-4j8v) | 8.2 | 1.16.0 | Axios: Proxy-Authorization Credential Leak to Origin Server Across HTTP-to-HTTPS Redirect in Axios Node.js HTTP Adapter |
| [GHSA-pf86-5x62-jrwf](https://osv.dev/GHSA-pf86-5x62-jrwf) | 7.4 | 1.15.1 | Axios: Prototype Pollution Gadgets - Response Tampering, Data Exfiltration, and Request Hijacking |
| [GHSA-pmv8-rq9r-6j72](https://osv.dev/GHSA-pmv8-rq9r-6j72) | 6.3 | 1.18.0 | Axios: Deep formToJSON Key Recursion Can Cause Denial of Service |
| [GHSA-pmwg-cvhr-8vh7](https://osv.dev/GHSA-pmwg-cvhr-8vh7) | 7.2 | 1.15.1 | Axios: Incomplete Fix for CVE-2025-62718 - NO_PROXY Protection Bypassed via RFC 1122 Loopback Subnet (127.0.0.0/8) in Axios 1.15.0 |
| [GHSA-q8qp-cvcw-x6jj](https://osv.dev/GHSA-q8qp-cvcw-x6jj) | 7.4 | 1.15.2 | Axios has prototype pollution read-side gadgets in HTTP adapter that allow credential injection and request hijacking |
| [GHSA-vf2m-468p-8v99](https://osv.dev/GHSA-vf2m-468p-8v99) | 5.3 | 1.15.1 | Axios: HTTP adapter streamed responses bypass maxContentLength |
| [GHSA-vh66-26gq-q6x8](https://osv.dev/GHSA-vh66-26gq-q6x8) | 6.9 | 1.20.0 | Axios: Prototype pollution gadget in fetch adapter can alter outbound requests |
| [GHSA-w9j2-pvgh-6h63](https://osv.dev/GHSA-w9j2-pvgh-6h63) | 4.8 | 1.15.1 | Axios: Authentication Bypass via Prototype Pollution Gadget in `validateStatus` Merge Strategy |
| [GHSA-xhjh-pmcv-23jw](https://osv.dev/GHSA-xhjh-pmcv-23jw) | 3.7 | 1.15.1 | Axios: Null Byte Injection via Reverse-Encoding in AxiosURLSearchParams |
| [GHSA-xx6v-rp6x-q39c](https://osv.dev/GHSA-xx6v-rp6x-q39c) | 5.4 | 1.15.1 | Axios: XSRF Token Cross-Origin Leakage via Prototype Pollution Gadget in `withXSRFToken` Boolean Coercion |

### `better-auth` 1.5.6

Found in the local production dependency graph; immediate parent(s): CMU study.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-2vg6-77g8-24mp](https://osv.dev/GHSA-2vg6-77g8-24mp) | 3.8 | 1.6.11 | Better Auth: Stale sessions persist after user deletion across admin, anonymous, and SCIM flows |
| [GHSA-392p-2q2v-4372](https://osv.dev/GHSA-392p-2q2v-4372) | 8.1 | 1.6.0 | Better Auth: OAuth refresh-token rotation forks the token family on concurrent redemption |
| [GHSA-7w99-5wm4-3g79](https://osv.dev/GHSA-7w99-5wm4-3g79) | 8.1 | 1.6.11 | @better-auth/oauth-provider's OAuth authorization-code grant allows concurrent redemption when two token requests race the find-then-delete primitive |
| [GHSA-86j7-9j95-vpqj](https://osv.dev/GHSA-86j7-9j95-vpqj) | 7.7 | 1.6.13 | Better Auth has stored XSS in the auth-server origin via javascript: redirect_uri in oidc-provider and mcp |
| [GHSA-965c-763c-88jm](https://osv.dev/GHSA-965c-763c-88jm) | 9.1 | 1.7.7 | better-auth: OAuth state can be used as a Magic Link to sign in as another user |
| [GHSA-9h47-pqcx-hjr4](https://osv.dev/GHSA-9h47-pqcx-hjr4) | 8.7 | 1.6.11 | Better Auth has insecure cryptographic defaults in oidcProvider: alg=none advertised and plain PKCE accepted by default |
| [GHSA-fmh4-wcc4-5jm3](https://osv.dev/GHSA-fmh4-wcc4-5jm3) | 7.7 | 1.6.11 | Better Auth vulnerable to unauthorized invitation acceptance via unverified email match in organization plugin |
| [GHSA-g38m-r43w-p2q7](https://osv.dev/GHSA-g38m-r43w-p2q7) | 8.3 | 1.6.11 | Better Auth has an account takeover issue via OAuth auto-link to unverified pre-registered email |
| [GHSA-pw9m-5jxm-xr6h](https://osv.dev/GHSA-pw9m-5jxm-xr6h) | 9.1 | 1.6.11 | Better Auth: OAuth refresh-token replay via missing client authentication on oidc-provider and mcp plugins |
| [GHSA-q747-mqgr-4gh7](https://osv.dev/GHSA-q747-mqgr-4gh7) | 8.1 | 1.7.16 | better-auth: Phone numbers can be claimed before they are verified |
| [GHSA-q84f-53jg-9ppm](https://osv.dev/GHSA-q84f-53jg-9ppm) | 8.1 | 1.7.0-rc.3 | better-auth: Device login approval does not show the requesting client or permissions |
| [GHSA-qq9h-g4jm-xgf3](https://osv.dev/GHSA-qq9h-g4jm-xgf3) | 8.3 | 1.6.22 | Better Auth: Account takeover via pre-account hijacking on magic-link and email-OTP sign-in |
| [GHSA-r4xp-prcw-77qf](https://osv.dev/GHSA-r4xp-prcw-77qf) | 7.4 | 1.7.7 | better-auth: OAuth Proxy lets an attacker sign in as another user |
| [GHSA-wxw3-q3m9-c3jr](https://osv.dev/GHSA-wxw3-q3m9-c3jr) | 5.3 | 1.6.2 | Better Auth: OAuth callback accepts mismatched `state` when cookie-backed state storage is used without PKCE |

### `brace-expansion` 2.0.1

Found in the local production dependency graph; immediate parent(s): minimatch.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-3jxr-9vmj-r5cp](https://osv.dev/GHSA-3jxr-9vmj-r5cp) | 7.7 | 2.1.2 | brace-expansion: DoS via exponential-time expansion of consecutive non-expanding {} groups |
| [GHSA-6j4f-fj2g-mc7p](https://osv.dev/GHSA-6j4f-fj2g-mc7p) | 7.5 | 2.1.5 | brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion |
| [GHSA-f886-m6hf-6m8v](https://osv.dev/GHSA-f886-m6hf-6m8v) | 6.5 | 2.0.3 | brace-expansion: Zero-step sequence causes process hang and memory exhaustion |
| [GHSA-mh99-v99m-4gvg](https://osv.dev/GHSA-mh99-v99m-4gvg) | 7.5 | 2.1.3 | brace-expansion: DoS via unbounded expansion length causing an out-of-memory process crash |
| [GHSA-q2hr-2g5m-vwhr](https://osv.dev/GHSA-q2hr-2g5m-vwhr) | 5.3 | 2.1.7 | brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service |
| [GHSA-qhr7-859c-m2p7](https://osv.dev/GHSA-qhr7-859c-m2p7) | 7.5 | 2.1.6 | brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion |
| [GHSA-rgw5-rvv9-x895](https://osv.dev/GHSA-rgw5-rvv9-x895) | 7.5 | 2.1.4 | brace-expansion: DoS via unbounded intermediate arrays, bypassing the CVE-2026-14257 mitigation |
| [GHSA-v6h2-p8h4-qcjw](https://osv.dev/GHSA-v6h2-p8h4-qcjw) | 3.1 | 2.0.2 | brace-expansion Regular Expression Denial of Service vulnerability |

### `cross-spawn` 7.0.6

Found in the local production dependency graph; immediate parent(s): @posthog/core, foreground-child.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-ghv9-86vm-4v8m](https://osv.dev/GHSA-ghv9-86vm-4v8m) | 9.2 | 7.1.0 | cross-spawn: Command injection on Windows when spawning batch files |
| [GHSA-m6qr-m48x-3xhh](https://osv.dev/GHSA-m6qr-m48x-3xhh) | 8.3 | 7.1.0 | cross-spawn: Argument injection on Windows via backslashes before a double quote |
| [GHSA-w3gc-668g-rf8f](https://osv.dev/GHSA-w3gc-668g-rf8f) | 8.1 | 7.1.1 | cross-spawn: Command injection on Windows when the command is not a plain program name or path |

### `defu` 6.1.4

Found in the local production dependency graph; immediate parent(s): better-auth.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-737v-mqg7-c878](https://osv.dev/GHSA-737v-mqg7-c878) | 7.5 | 6.1.5 | defu: Prototype pollution via `__proto__` key in defaults argument |

### `dompurify` 3.3.1

Found in the local production dependency graph; immediate parent(s): posthog-js.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-39q2-94rc-95cp](https://osv.dev/GHSA-39q2-94rc-95cp) | 5.3 | 3.4.0 | DOMPurify's ADD_TAGS function form bypasses FORBID_TAGS due to short-circuit evaluation |
| [GHSA-55q2-fjhq-7xh7](https://osv.dev/GHSA-55q2-fjhq-7xh7) | 5.1 | 3.4.13 | DOMPurify: IN_PLACE hook removal leaves a detached subtree executable, causing XSS |
| [GHSA-6688-9rhm-gjv2](https://osv.dev/GHSA-6688-9rhm-gjv2) | unknown | 3.4.16 | DOMPurify: IN_PLACE returns a force-removed rawtext root whose text carries attacker markup - pure HTML reparse executes |
| [GHSA-76mc-f452-cxcm](https://osv.dev/GHSA-76mc-f452-cxcm) | 6.1 | 3.4.7 | DOMPurify: Hook mutation of `data.allowedTags` / `data.allowedAttributes` permanently pollutes `DEFAULT_ALLOWED_TAGS` / `DEFAULT_ALLOWED_ATTR` |
| [GHSA-c2j3-45gr-mqc4](https://osv.dev/GHSA-c2j3-45gr-mqc4) | 2.1 | 3.4.12 | DOMPurify: `CUSTOM_ELEMENT_HANDLING` bypasses `afterSanitizeElements` for allowed custom elements. |
| [GHSA-c6gr-qvv4-5v3f](https://osv.dev/GHSA-c6gr-qvv4-5v3f) | unknown | 3.4.17 | DOMPurify: SMIL attributeName=href guard is skipped when PARSER_MEDIA_TYPE is application/xhtml+xml |
| [GHSA-cj63-jhhr-wcxv](https://osv.dev/GHSA-cj63-jhhr-wcxv) | 5.3 | 3.3.2 | DOMPurify USE_PROFILES prototype pollution allows event handlers |
| [GHSA-cjmm-f4jc-qw8r](https://osv.dev/GHSA-cjmm-f4jc-qw8r) | 5.3 | 3.3.2 | DOMPurify ADD_ATTR predicate skips URI validation |
| [GHSA-cmwh-pvxp-8882](https://osv.dev/GHSA-cmwh-pvxp-8882) | 5.1 | 3.4.11 | DOMPurify: Permanent `ALLOWED_ATTR` pollution via `setConfig()` bypassing the hook clone-guard (incomplete fix of the 3.4.7 hook-pollution patch) |
| [GHSA-crv5-9vww-q3g8](https://osv.dev/GHSA-crv5-9vww-q3g8) | 6.8 | 3.4.0 | DOMPurify has a SAFE_FOR_TEMPLATES bypass in RETURN_DOM mode |
| [GHSA-gvmj-g25r-r7wr](https://osv.dev/GHSA-gvmj-g25r-r7wr) | 2.0 | 3.4.8 | DOMPurify: SAFE_FOR_TEMPLATES bypass - template expressions survive sanitization inside <template> content when using DOM output modes |
| [GHSA-h7mw-gpvr-xq4m](https://osv.dev/GHSA-h7mw-gpvr-xq4m) | 6.0 | 3.4.0 | DOMPurify: FORBID_TAGS bypassed by function-based ADD_TAGS predicate (asymmetry with FORBID_ATTR fix) |
| [GHSA-h8r8-wccr-v5f2](https://osv.dev/GHSA-h8r8-wccr-v5f2) | 6.9 | 3.3.2 | DOMPurify is vulnerable to mutation-XSS via Re-Contextualization |
| [GHSA-hpcv-96wg-7vj8](https://osv.dev/GHSA-hpcv-96wg-7vj8) | 6.1 | 3.4.6 | DOMPurify: Cross-realm IN_PLACE sanitization leaves executable markup intact via realm-bound `instanceof` checks |
| [GHSA-hrxw-jjj6-2g2j](https://osv.dev/GHSA-hrxw-jjj6-2g2j) | 7.6 | 3.5.0 | DOMPurify SAFE_FOR_TEMPLATES bypass: nested <form> makes a template expression reassemble when sanitized output is reparsed |
| [GHSA-mrv2-3pqr-j5jr](https://osv.dev/GHSA-mrv2-3pqr-j5jr) | 2.3 | 3.4.17 | DOMPurify IN_PLACE: hook that removes a parent or sibling leaves the detached subtree's event handlers armed (incomplete fix for GHSA-p98j-92pf-mc4p) |
| [GHSA-qm7q-q8h9-jg8q](https://osv.dev/GHSA-qm7q-q8h9-jg8q) | 6.1 | 3.4.18 | DOMPurify: SAFE_FOR_TEMPLATES bypass: template expressions reassemble when sanitized output is reparsed (nested <form> and orphaned end tags) |
| [GHSA-r47g-fvhr-h676](https://osv.dev/GHSA-r47g-fvhr-h676) | 6.1 | 3.4.6 | DOMPurify: IN_PLACE mode preserves attributes of a clobbered root element, allowing XSS via attacker-controlled root DOM |
| [GHSA-rp9w-3fw7-7cwq](https://osv.dev/GHSA-rp9w-3fw7-7cwq) | 5.1 | 3.4.7 | DOMPurify IN_PLACE Sanitization Bypass via Attached Shadow Root Inside <template>.content |
| [GHSA-v2wj-7wpq-c8vv](https://osv.dev/GHSA-v2wj-7wpq-c8vv) | 6.1 | 3.3.2 | DOMPurify contains a Cross-site Scripting vulnerability |
| [GHSA-v9jr-rg53-9pgp](https://osv.dev/GHSA-v9jr-rg53-9pgp) | 6.9 | 3.4.0 | DOMPurify: Prototype Pollution to XSS Bypass via CUSTOM_ELEMENT_HANDLING Fallback |
| [GHSA-vxr8-fq34-vvx9](https://osv.dev/GHSA-vxr8-fq34-vvx9) | 2.1 | 3.4.9 | DOMPurify: Trusted Types policy survives `clearConfig()` and can poison later `RETURN_TRUSTED_TYPE` output |
| [GHSA-x4vx-rjvf-j5p4](https://osv.dev/GHSA-x4vx-rjvf-j5p4) | unknown | -- | DOMPurify: `IN_PLACE` mode trusts attacker-controlled `nodeName` on live non-form nodes, allowing script retention and XSS via attacker-supplied DOM objects |

### `fflate` 0.4.8

Found in the local production dependency graph; immediate parent(s): posthog-js.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-px8p-9vwx-vf98](https://osv.dev/GHSA-px8p-9vwx-vf98) | 7.5 | 0.4.9 | fflate unzipSync can enter an infinite loop when parsing malformed ZIP64 archives |

### `follow-redirects` 1.15.9

Found in the local production dependency graph; immediate parent(s): axios.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-r4q5-vmmm-2653](https://osv.dev/GHSA-r4q5-vmmm-2653) | 6.9 | 1.16.0 | follow-redirects leaks Custom Authentication Headers to Cross-Domain Redirect Targets |

### `form-data` 4.0.1

Found in the local production dependency graph; immediate parent(s): axios.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-fjxv-7rqg-78g4](https://osv.dev/GHSA-fjxv-7rqg-78g4) | 9.4 | 4.0.4 | form-data uses unsafe random function in form-data for choosing boundary |
| [GHSA-hmw2-7cc7-3qxx](https://osv.dev/GHSA-hmw2-7cc7-3qxx) | 8.7 | 4.0.6 | form-data: CRLF injection in form-data via unescaped multipart field names and filenames |

### `glob` 10.3.10

Found in the local production dependency graph; immediate parent(s): rimraf, sucrase.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-3g3m-2fjr-6pw4](https://osv.dev/GHSA-3g3m-2fjr-6pw4) | 6.3 | 13.0.7 | Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal |
| [GHSA-5j98-mcp5-4vw2](https://osv.dev/GHSA-5j98-mcp5-4vw2) | 7.5 | 10.5.0 | glob CLI: Command injection via -c/--cmd executes matches with shell:true |

### `hono` 4.12.33

Found in the local production dependency graph; immediate parent(s): CMU study.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-3gg2-335m-rxc6](https://osv.dev/GHSA-3gg2-335m-rxc6) | 3.4 | 4.13.16 | Hono: `css` helper does not escape a closing tag split between the template and an interpolated value, allowing HTML injection |
| [GHSA-46wx-v44x-9hh2](https://osv.dev/GHSA-46wx-v44x-9hh2) | 5.3 | 4.13.16 | Hono: `csrf()` does not check requests sent by hyperlink auditing (`text/ping`) |
| [GHSA-4h7h-rv7c-7m2v](https://osv.dev/GHSA-4h7h-rv7c-7m2v) | 5.3 | 4.13.16 | Hono: `validator('form')` skips validation for `multipart/form-data` requests with extra parameters |
| [GHSA-4m76-xfj5-7975](https://osv.dev/GHSA-4m76-xfj5-7975) | 5.3 | 4.13.16 | Hono: `mount()` and `app.mount()` can forward a path that bypasses middleware scoped inside the mount prefix |
| [GHSA-54fx-42gc-7vw4](https://osv.dev/GHSA-54fx-42gc-7vw4) | 5.3 | 4.12.34 | Hono: Algorithmic Complexity DoS in Language Middleware |
| [GHSA-5r4p-p66f-jhc7](https://osv.dev/GHSA-5r4p-p66f-jhc7) | 5.3 | 4.13.11 | Hono: `serveStatic` decodes the request path a second time, leading to bypass of middleware on static paths |
| [GHSA-79qm-7rj5-m7r9](https://osv.dev/GHSA-79qm-7rj5-m7r9) | 3.7 | 4.12.34 | Hono: Proxy Helper does not remove response headers listed in the `Connection` header |
| [GHSA-8j4g-w8fx-2239](https://osv.dev/GHSA-8j4g-w8fx-2239) | 5.3 | 4.12.34 | Hono: ReDoS in CORS middleware via Access-Control-Request-Headers |
| [GHSA-crvj-82cr-hjcx](https://osv.dev/GHSA-crvj-82cr-hjcx) | 5.9 | 4.13.5 | Hono: Query parser reads parameters after the URL fragment, causing cache-key and proxy interpretation differentials |
| [GHSA-f23p-vx2j-j53r](https://osv.dev/GHSA-f23p-vx2j-j53r) | 4.8 | 4.12.34 | Hono: `memo()` retains SSR output across requests, leading to cross-user data disclosure |
| [GHSA-fchq-xxfc-3c5m](https://osv.dev/GHSA-fchq-xxfc-3c5m) | 3.7 | 4.13.26 | Hono: AWS Lambda adapters put the `Host` header into the request URL without a check, leading to path confusion behind an Application Load Balancer |
| [GHSA-g6gw-c38x-mqfc](https://osv.dev/GHSA-g6gw-c38x-mqfc) | 5.3 | 4.13.5 | Hono: Unbounded dot-notation nesting in `parseBody()` can cause memory exhaustion |
| [GHSA-gqvv-2mrq-wpjv](https://osv.dev/GHSA-gqvv-2mrq-wpjv) | 6.5 | 4.13.5 | Hono: Incomplete fix for CVE-2026-39408: `toSSG()` still writes files outside the output directory |
| [GHSA-h7mg-cq63-vhpq](https://osv.dev/GHSA-h7mg-cq63-vhpq) | 5.3 | 4.13.16 | Hono: RegExpRouter skips wildcard middleware for some route sets and for paths with an encoded line terminator |
| [GHSA-hxh3-vqpv-xpqv](https://osv.dev/GHSA-hxh3-vqpv-xpqv) | 4.7 | 4.13.7 | hono/jsx renders plain strings unescaped in boundary components, leading to XSS |

### `kysely` 0.28.14

Found in the local production dependency graph; immediate parent(s): @better-auth/core, @better-auth/kysely-adapter, better-auth.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-pv5w-4p9q-p3v2](https://osv.dev/GHSA-pv5w-4p9q-p3v2) | 7.5 | 0.28.17 | Kysely: JSON-path traversal injection via unsanitized path-leg metacharacters in `JSONPathBuilder.key()` / `.at()` |

### `micromatch` 4.0.7

Found in the local production dependency graph; immediate parent(s): fast-glob, tailwindcss.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-952p-6rrq-rcjv](https://osv.dev/GHSA-952p-6rrq-rcjv) | 5.3 | 4.0.8 | Regular Expression Denial of Service (ReDoS) in micromatch |

### `minimatch` 9.0.5

Found in the local production dependency graph; immediate parent(s): glob.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-23c5-xmqv-rm74](https://osv.dev/GHSA-23c5-xmqv-rm74) | 7.5 | 9.0.7 | minimatch ReDoS: nested \*() extglobs generate catastrophically backtracking regular expressions |
| [GHSA-3ppc-4f35-3m26](https://osv.dev/GHSA-3ppc-4f35-3m26) | 8.7 | 9.0.6 | minimatch has a ReDoS via repeated wildcards with non-matching literal in pattern |
| [GHSA-7r86-cg39-jmmj](https://osv.dev/GHSA-7r86-cg39-jmmj) | 7.5 | 9.0.7 | minimatch has ReDoS: matchOne() combinatorial backtracking via multiple non-adjacent GLOBSTAR segments |
| [GHSA-c859-jr93-m5j4](https://osv.dev/GHSA-c859-jr93-m5j4) | 5.4 | 11.0.8 | minimatch: minimatch.escape() output matches more or less than the literal input |
| [GHSA-g3hv-75wg-m249](https://osv.dev/GHSA-g3hv-75wg-m249) | 6.9 | 11.0.1 | minimatch has potential denial of service via globparts amplification |

### `parse5` 8.0.1

Not returned by the local `pnpm why --prod` query; deployed-artifact presence remains unverified.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-wp8c-jm64-5g84](https://osv.dev/GHSA-wp8c-jm64-5g84) | 8.7 | 8.1.1 | parse5: denial of service through incorrect low-surrogate pairing |

### `picomatch` 2.3.1

Found in the local production dependency graph; immediate parent(s): anymatch, micromatch, readdirp.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-3v7f-55p6-f55p](https://osv.dev/GHSA-3v7f-55p6-f55p) | 5.3 | 2.3.2 | Picomatch: Method Injection in POSIX Character Classes causes incorrect Glob Matching |
| [GHSA-c2c7-rcm5-vvqj](https://osv.dev/GHSA-c2c7-rcm5-vvqj) | 7.5 | 2.3.2 | Picomatch has a ReDoS vulnerability via extglob quantifiers |

### `postcss-selector-parser` 6.1.0

Found in the local production dependency graph; immediate parent(s): postcss-nested, tailwindcss.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-67xj-gfww-g738](https://osv.dev/GHSA-67xj-gfww-g738) | 5.9 | 6.1.6 | postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion |
| [GHSA-rj75-hqrm-r3gf](https://osv.dev/GHSA-rj75-hqrm-r3gf) | 5.9 | 6.1.5 | PostCSS: Quadratic complexity in flat selector parsing allows CPU exhaustion |
| [GHSA-w9m9-85wc-3x92](https://osv.dev/GHSA-w9m9-85wc-3x92) | 4.3 | 6.1.3 | postcss-selector-parser allows denial of service through uncontrolled AST recursion |

### `protobufjs` 7.6.4

Found in the local production dependency graph; immediate parent(s): @opentelemetry/otlp-transformer.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-85hq-9rm8-3w8q](https://osv.dev/GHSA-85hq-9rm8-3w8q) | 3.7 | 7.6.6 | protobufjs: Malformed protobuf input can be decoded across field and message boundaries |
| [GHSA-j3f2-48v5-ccww](https://osv.dev/GHSA-j3f2-48v5-ccww) | 5.3 | 7.6.5 | protobufjs: Denial of Service via infinite loop in .proto option parsing |
| [GHSA-vr58-973w-rrxh](https://osv.dev/GHSA-vr58-973w-rrxh) | 6.9 | 7.6.6 | protobufjs: Unbounded recursion in Any.fromObject conversion |

### `qs` 6.15.0

Found in the local production dependency graph; immediate parent(s): googleapis-common.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-4mjr-xmp4-gh2g](https://osv.dev/GHSA-4mjr-xmp4-gh2g) | 6.3 | 6.16.0 | qs: Denial of Service via Attacker Controlled isBuffer |
| [GHSA-6pq8-jhm2-2vcw](https://osv.dev/GHSA-6pq8-jhm2-2vcw) | 6.3 | 6.16.1 | qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS) |
| [GHSA-q8mj-m7cp-5q26](https://osv.dev/GHSA-q8mj-m7cp-5q26) | 6.3 | 6.15.2 | qs has a remotely triggerable DoS: qs.stringify crashes with TypeError on null/undefined entries in comma-format arrays when encodeValuesOnly is set |
| [GHSA-x5fp-wj9c-mxmx](https://osv.dev/GHSA-x5fp-wj9c-mxmx) | 6.3 | 6.16.0 | qs array-limit bypass via bracket-key comma parsing |

### `source-map-js` 1.2.1

Found in the local production dependency graph; immediate parent(s): postcss, postcss.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-68fv-2mgg-jv7q](https://osv.dev/GHSA-68fv-2mgg-jv7q) | 8.7 | 1.2.2 | source-map-js allows event-loop denial of service through indexed source-map section offsets |

### `undici` 7.29.1

Not returned by the local `pnpm why --prod` query; deployed-artifact presence remains unverified.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-2m5v-pch6-74hx](https://osv.dev/GHSA-2m5v-pch6-74hx) | 7.4 | 7.30.1 | undici vulnerable to TLS certificate validation bypass via dropped tls options in Agent |
| [GHSA-4qv8-2p9j-2685](https://osv.dev/GHSA-4qv8-2p9j-2685) | 5.9 | 7.30.1 | undici vulnerable to Denial of Service via unbounded memory in the EventSource parser |
| [GHSA-4w7w-5xrc-9h26](https://osv.dev/GHSA-4w7w-5xrc-9h26) | 7.4 | 7.30.1 | undici vulnerable to cache poisoning and cross-user disclosure via cross-origin redirects |
| [GHSA-55wc-3pg8-jfw6](https://osv.dev/GHSA-55wc-3pg8-jfw6) | 5.9 | 7.30.1 | undici vulnerable to Denial of Service via unhandled exception in the decompress interceptor |
| [GHSA-9fm3-97px-rjf6](https://osv.dev/GHSA-9fm3-97px-rjf6) | 5.9 | 7.30.1 | undici WebSocket client vulnerable to Denial of Service via unbounded automatic PONG buffering |
| [GHSA-f72v-6w45-q472](https://osv.dev/GHSA-f72v-6w45-q472) | 5.9 | 7.30.1 | undici vulnerable to Subresource Integrity bypass via non-lowercase algorithm tokens |
| [GHSA-qrxm-fqhp-jwvm](https://osv.dev/GHSA-qrxm-fqhp-jwvm) | 7.5 | 7.30.1 | undici vulnerable to Denial of Service via TLS 1.2 certificate-changing renegotiation |
| [GHSA-xjj6-f33q-929c](https://osv.dev/GHSA-xjj6-f33q-929c) | 7.5 | 7.30.1 | undici vulnerable to Denial of Service via unhandled error on excessive content-encodings |

### `vite` 8.3.0

Not returned by the local `pnpm why --prod` query; deployed-artifact presence remains unverified.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-587h-7wmj-h5pm](https://osv.dev/GHSA-587h-7wmj-h5pm) | 7.5 | 8.3.3 | launch-editor: `fs.existsSync()` existence check can be bypassed on Windows |
| [GHSA-698v-4r3x-3vcv](https://osv.dev/GHSA-698v-4r3x-3vcv) | 6.3 | 8.3.3 | launch-editor: escapeCmdArgs() omits % escaping on Windows |
| [GHSA-9jrq-w75r-8gcw](https://osv.dev/GHSA-9jrq-w75r-8gcw) | 2.1 | 8.3.3 | Vite: Cross origin script execution through Vite custom middleware |
| [GHSA-p4f5-76q4-ffq7](https://osv.dev/GHSA-p4f5-76q4-ffq7) | 9.1 | 8.3.7 | Vite: Network-exposed development server permits remote code execution |
| [GHSA-r825-w8mm-5pxw](https://osv.dev/GHSA-r825-w8mm-5pxw) | 6.3 | 8.3.3 | launch-editor: Editor CLI flag misinterpretation causing arbitrary command execution for some editors |
| [GHSA-rq7h-c2jc-7f22](https://osv.dev/GHSA-rq7h-c2jc-7f22) | 6.3 | 8.3.3 | Vite: Files outside `server.fs.allow` could be served when project paths match system paths on non-Windows machine |
| [GHSA-vfpm-58rq-9qcg](https://osv.dev/GHSA-vfpm-58rq-9qcg) | 6.3 | 8.3.3 | Vite: First 4 bytes of files outside of `server.fs` setting is exposed by `?vite-wasm-instance` |

### `yaml` 1.10.2

Found in the local production dependency graph; immediate parent(s): cosmiconfig.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-48c2-rrv3-qjmp](https://osv.dev/GHSA-48c2-rrv3-qjmp) | 4.3 | 1.10.3 | yaml is vulnerable to Stack Overflow via deeply nested YAML collections |

### `yaml` 2.4.5

Found in the local production dependency graph; immediate parent(s): postcss-load-config.

| Advisory | Scanner CVSS | Reported fixed version | Scanner summary |
| --- | --- | --- | --- |
| [GHSA-48c2-rrv3-qjmp](https://osv.dev/GHSA-48c2-rrv3-qjmp) | 4.3 | 2.8.3 | yaml is vulnerable to Stack Overflow via deeply nested YAML collections |
