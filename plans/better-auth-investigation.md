# Better Auth security and migration investigation

Research as of December 29, 2026. Branch `investigate-better-auth` was rebased
onto `origin/main` (`36b9607`), including the local directory opt-in and the
feed hydration fix. The separate Kennel checkpoint remains on
`research-kennel-migration` (`ac2e323`). This branch makes no authentication
or dependency changes. Results below describe temporary npm prototypes, not a
finished migration or the Kennel pnpm lockfile.

## Decisions and constraints

- Keep ScottyLabs Keycloak and Ricochet for identity and the callback relay.
- Investigate `openid-client` first and implement it if it proves suitable;
  defer further Better Auth research unless this approach is unsuitable or
  requires complex workarounds.
- The lead chose to preserve the existing account tables and Keycloak-to-user
  links as the initial design; old sessions may be invalidated by switching
  session mechanisms, requiring a one-time sign-in.
- A one-time sign-out is acceptable if it makes the change safer or simpler.
  Preserve existing users, identities, profiles, groups, blocks, Calendar
  connections and other associated data in every option.
- The project lead will choose the approach before implementation. Do not
  bypass sign-in protections or suppress security checks to make an option work.
- ScottyLabs documentation describes Keycloak and Ricochet, but the materials
  inspected do not establish a required application authentication library.

## What Study uses today

Keycloak checks a person's identity. Ricochet helps route the sign-in callback
to the right Study deployment. Better Auth integrates that sign-in with Study,
creates and reads application sessions and stores identity/account information
through Prisma. Study's client hooks and server routes depend on it. LDAP and
Study's own authorization rules are separate checks that must continue working.
Google Calendar has its own connection flow, though it shares infrastructure
and depends on Study users and sessions.

Study currently resolves Better Auth 1.5.6. Its configured generic OAuth
provider uses PKCE and passes a dynamically generated relay state parameter.
The exact interaction with newer supported Better Auth APIs and Ricochet needs
to be established; a package update alone is not enough.

## PR #103's authentication approach

Inspected the locally retained PR head `3af69ee7c00a81d0922332ca62055872fa99e47e`.
PR #103 removes Better Auth and uses `openid-client` 6.x for OpenID Connect
with the same Keycloak and Ricochet platform services. This is a concrete
example of option D below, not another Better Auth update. Its own code adds
login, callback, logout and session endpoints, a browser session hook, database
session creation and lookup, and Keycloak-subject-to-Study-user mapping. It
sets a 30-day session lifetime. Its OIDC integration explicitly uses PKCE,
state and nonce checks; the library handles the protocol interaction while
Study owns the surrounding session and account lifecycle. The package reports
OpenID certification for specified profiles and a maintained 6.x line; that
does not certify Study's implementation. See [openid-client](https://github.com/panva/openid-client).

The migration copies existing Keycloak account IDs from `Account` into a new
unique `User.oidc_subject`, deletes every existing session, and drops the
`Account` and `Verification` tables. It intends to preserve existing Study
user IDs, so related records remain associated where the mapping is correct.
The one-time sign-out is compatible with the lead's decision, but dropping
tables loses their contents and complicates rollback. Users lacking a suitable
Keycloak account mapping, unexpected identities or duplicates, account data
needed elsewhere, and restoration must be investigated on representative data
before any migration is approved. No production data was examined.

This is a valid architectural candidate, but PR #103's code has not been
established as production-ready. The branch includes an implementation, not
proof of successful local and preview login, complete auth tests, migration
and rollback tests, or full session-lifecycle review. The PR's browser hook
caches a session lookup for a page load, and the server creates fixed-lifetime
sessions; compare expiration, sign-out, refresh and cross-tab behavior with the
current app. Its checked-in tests do not directly exercise the new sign-in or
user-mapping functions by name. A tailored implementation could make different
choices and retain data until a tested cleanup, subject to the lead's approval.

ScottyLabs' [governance feature guide](https://docs.governance.scottylabs.org/features/)
documents Keycloak OIDC clients and their environment configuration. The
[Kennel local-development guide](https://docs.kennel.scottylabs.org/guides/local-development/)
describes the local Ricochet relay and service callback URL. Neither names a
required JavaScript auth library. Its [Tartan Vote authentication documentation](https://git.cmu.dev/ScottyLabs/tartan-vote/src/branch/main/docs/crates/voting-app/auth.md)
shows another project using the same services with `axum-oidc` and
`tower-sessions` in Rust. This is an example of an application-specific
choice, not a Next.js package recommendation or evidence that PR #103 was
tested or endorsed by the platform team. No explicit ScottyLabs recommendation
for `openid-client`, Better Auth, or Auth.js was found in the sources searched.

## Security scan and applicability

An OSV scan of the current npm lockfile reported **19 package/advisory matches**:
14 against Better Auth itself, one each against its dependencies `defu` and
`kysely`, and three against `glob`/`minimatch`. These are scanner matches, not
19 confirmed exploitable problems in Study. The latter three are separate from
the Better Auth choice. Registry and advisory data change over time; rescan the
actual lock and deployed artifact before a release.

The 14 Better Auth matches have these published severities: two critical,
ten high, one moderate, and one low. The two critical findings concern Magic
Link plus OAuth and an OIDC-provider/MCP feature, respectively. Those features
are not explicitly enabled in Study's checked-in auth configuration. Several
other findings similarly require plugins or login methods that are not
explicitly enabled. The cookie-backed-state finding is relevant to a feature
Study uses, but its reported conditions also concern PKCE; Study explicitly
enables PKCE. These observations are not proof of safety: verify effective
defaults, deployed version and configuration, all remaining advisory
conditions, and the indirect dependencies individually. Ricochet is not the
same thing as Better Auth's OAuth Proxy plugin.

The indirect `defu` and `kysely` findings are rated high by their advisories;
whether the affected paths are used in Study requires a separate assessment.
Do not assume that a vulnerable dependency is reachable merely because it is
in a lockfile, or that it is harmless without checking.

## Update experiments

In disposable copies, using a clean npm install with Node 22:

| Candidate | Scanner result | Verification and limitations |
| --- | --- | --- |
| Current 1.5.6 | 19 matches, including 14 Better Auth and two indirect auth-dependency matches. | Baseline; deployed artifact and runtime exposure not established by the scan. |
| Better Auth 1.6.35 | 11 matches across nine advisory IDs. A newly reported rate-limiting advisory, GHSA-44jh-23m7-hpcf, affects three package/version entries; its applicability to Study's Prisma configuration and rate-limit storage needs checking. Other auth findings remain. | Typecheck and 157 unit plus seven integration tests passed. These tests substantially mock authentication; live sign-in has not been verified. |
| Better Auth 1.7.32 | Four matches remain: `defu` plus three unrelated `glob`/`minimatch` matches; no new matches in this prototype. A separate targeted `defu` refresh left the three unrelated matches. | The existing 157 unit and seven integration tests passed, but TypeScript failed on the removed `genericOAuthClient` import and the dynamic `authorizationUrlParams` configuration. No production build or real login was completed. |

Version 1.7's [upgrade guide](https://better-auth.com/docs/guides/1-7-upgrade-guide)
changes the client API and OAuth callback path. The current
[generic OAuth documentation](https://better-auth.com/docs/plugins/generic-oauth)
also restricts overriding reserved authorization parameters. Study's dynamic
relay state must therefore be reconciled with a supported, secure integration;
the experiment did not establish one. Check callback registration, Ricochet,
preview URLs, profile mapping, schema changes and session compatibility rather
than assuming that the documented example matches Study's setup.

### Ricochet compatibility investigation after rebasing

Ricochet's [source and documentation](https://codeberg.org/anish/ricochet)
at research revision `69006ccc7d9688e3db5978f1548a1907a1d0b89f` say that
the OAuth state must be a base64url JSON envelope containing `return_to`; the
relay forwards that same state unchanged to the app callback. The README at
Study's older, pinned local revision `ddc58bcad0bb2b898f900a3c13c94c263e797ad2`
documents the same state format and unchanged forwarding. The version running
in deployed environments has not been confirmed.

Better Auth 1.7.32's installed source generates a random state and compares
the callback value against the value it stored. Its authorization URL helper
reserves `state` and does not permit it to be supplied through extra
authorization parameters. This explains why Study's current dynamic relay
state configuration is incompatible with the straightforward 1.7 upgrade.
The official [state documentation](https://better-auth.com/docs/reference/errors/state_not_found)
also describes preserving and verifying the generated state. We have not found
a documented integration point that satisfies both requirements while retaining
all checks. This is a specific incompatibility, not proof that no secure or
supported integration exists; no real 1.7 sign-in experiment has yet passed.

PR #103 explicitly creates the relay envelope while using `openid-client` for
the OIDC exchange and verification. This gives it a clearer fit to Ricochet's
documented interface, but the PR's implementation and real login have not
been verified. Its session, account mapping and migration still need review.
Do not disable Better Auth state checks to force an upgrade.

The local-development directory bypass now makes real sign-in verification
possible. Use a disposable local database and non-production credentials for
any candidate experiment; avoid the PR #103 destructive migration on the
existing development database. Verify existing-user identity mapping, new
users, logout, sessions and relay behavior before recommending a final design.

**Synthetic relay proof:** In a disposable directory, `openid-client` 6.9.1
constructed an authorization URL containing a Ricochet-formatted state. A
local Ricochet process accepted a simulated callback and returned the same
state and authorization code to the local application callback. This used no
real provider, credentials, or database; it establishes the relay boundary,
not a complete sign-in or account migration. Session handling, real Keycloak
login, existing-account mapping and security tests remain to be completed.
An isolated in-memory local Keycloak/Ricochet proof is prepared at
`/private/tmp/study-oidc-proof/live-proof.mjs`; it does not change the app or
database. It requires the development services and secrets in a devenv shell.
The lead confirmed that the real local Keycloak sign-in through this proof
succeeded. It exchanged the authorization code and verified the flow without
storing a Study user or session. The subsequent Study implementation was
verified locally for existing-user sign-in, sign-out, profile changes, group
creation and Calendar event creation; the real new-user and preview tests remain
outstanding. Temporary files are
not part of the PR and may be removed by the operating system.

## Options for the lead

### OIDC implementation security review (work in progress)

The lead confirmed local sign-in, sign-out, profile changes, group creation,
Calendar event creation, and a real new-user sign-in after explicitly requesting
removal of the sole local development user. Account-continuity automated tests
use a disposable database; deployment and rollback tests are still pending.
The following are findings or conditions to resolve, not proof of exploitation:

| Severity | Finding | Status or action |
| --- | --- | --- |
| Conditional; likelihood low under the lead's stated SSO constraints | Keycloak reports email as unverified, but Study uses email for pending blocks and as a unique user identifier. A changeable or untrusted address could misdirect blocks or cause a matching-address signup to fail. The implementation does not link existing accounts by email. | The lead reports ScottyLabs sign-in uses university SSO and addresses cannot be changed, and considers this not a concern. This operational assurance has not been independently verified; record the dependency on that identity policy. |
| Medium, conditional | OIDC flow cookies use `AUTH_SECRET`; the environment schema requires a nonempty value but does not enforce a minimum length or verify randomness. A weak or exposed secret would undermine signed flow cookies. | The lead provisioned new secrets for dev, preview and production. Value-free checks confirmed 64-character hexadecimal formatting in all three profiles, which alone does not prove randomness. Document rotation and verify the real flow before deployment. |
| Medium, verification gap | The new session and callback code is application-owned. Automated tests exercise account continuity, expiry, renewal, sign-out, cookie refresh, unverified email and same-origin logout, but mock the identity provider. | Real local new-user sign-in succeeded. Verify the preview deployment and rollback; CI and deployment verification remain pending. |

The login flow uses PKCE, nonce and state verification through `openid-client`,
and short-lived signed HttpOnly cookies; the session token is hashed in the
database. Existing accounts are found by provider and subject, not by email.
Logout checks the request origin, and only same-origin post-login paths are
accepted. These observations do not replace an independent security review.
Semgrep auto scanned the OIDC module and four routes and reported zero findings;
the npm OSV scan reported the three existing glob/minimatch matches and no
Better Auth matches. A disposable combined Kennel/auth pnpm lock has 49
package/advisory matches, including two critical scanner ratings; applicability
has not been established. A fresh pnpm resolution reduced these to the same
three glob/minimatch matches, but changed numerous resolved packages including
Prisma, so it requires separate review and Nix engine compatibility checks.
Results are time-specific and do not establish safety.

| Option | Benefits | Costs and open questions |
| --- | --- | --- |
| A. Investigate and implement a supported Better Auth 1.7 update, if Ricochet integration can be proven. | Retains the existing library and most of its integration; prototype removes all current Better Auth matches and the Kysely match. Keeps Keycloak and Ricochet. | Requires solving the relay/API and callback changes, reviewing the `defu` resolution, checking data/schema and real sessions, and testing real logins. The prototype does not yet build. |
| B. Use 1.6 temporarily while researching the long-term path. | Smaller initial API change in the prototype; existing typecheck and tests pass. | Leaves multiple findings and introduces a newly reported advisory match. Real sign-in remains unverified; may require a second migration soon. A release tag alone does not establish long-term maintenance. |
| C. Replace Better Auth with Auth.js, retaining Keycloak and Ricochet. | Auth.js documents a Keycloak provider and Prisma integration; an option if the supported Better Auth relay integration proves unsuitable. | Requires rewriting session and sign-in integration, mapping existing account and user records, and proving Ricochet compatibility and rollback. Auth.js is also maintained by the Better Auth team, which recommends Better Auth for new projects; it is not an independent maintenance path. |
| D. Use `openid-client` with an application-owned session integration, as PR #103 proposes. | Uses an established OIDC library, fits Study's narrower requirements, and has an existing reference for Keycloak/Ricochet. | Study owns more session, callback, account-linking and maintenance work. PR #103's integration, migration, rollback and real Ricochet flow remain unverified and need a focused review and tests. |
| E. Retain 1.5.6 temporarily while researching. | No immediate auth migration or user disruption. | Leaves the existing flagged versions in place and may block security checks. Only a time-limited risk decision after applicability and deployment are reviewed; not a long-term fix. |

The lead chose option D, preserving the existing account links and tables, after
the local Ricochet/Keycloak proof. The implementation and verification are in
progress. Do not infer safety from package count or scanner matches alone;
review behavior, rollback, ongoing maintenance and Study-owned security code.

Sources: [Better Auth 1.7 migration](https://better-auth.com/docs/guides/1-7-upgrade-guide),
[generic OAuth](https://better-auth.com/docs/plugins/generic-oauth),
[Auth.js Keycloak provider](https://authjs.dev/getting-started/providers/keycloak),
[Auth.js Prisma adapter](https://authjs.dev/getting-started/adapters/prisma), and
[Auth.js maintenance announcement](https://better-auth.com/blog/authjs-joins-better-auth).

## Steps before an implementation PR is ready

1. Confirm the deployed version/configuration and assess each remaining
   advisory, including the actual uses of indirect dependencies. Compare npm
   and the eventual Kennel pnpm lock and runtime artifact.
1. Research a supported Better Auth 1.7/Ricochet integration, including state,
   callback URLs and preview deployments. Prototype it without production
   secrets or changes to live data; if it cannot be established, present a
   concrete alternative for the lead to choose.
1. Check generated schema changes and map existing accounts to stable Study
   user IDs. Plan migration, backup and rollback, including in-flight sign-ins.
   Determine whether old sessions survive or require the approved sign-out.
1. Add meaningful tests for existing and new users, identity mapping, session
   and sign-out, LDAP eligibility, access restrictions, pending blocks, groups,
   profiles and Calendar connections. Use dedicated test data and a test DB.
1. Verify real local sign-in with Keycloak/Ricochet, repeatable tests, typecheck,
   production build, scanner results, CI and an actual preview deployment.
   Verify data continuity and rollback before production. Existing mocked auth
   tests alone cannot establish that real sign-in works.
1. Coordinate the chosen implementation with the Kennel branch and its pnpm
   release-age policy; avoid silently granting package-age exceptions. Update
   this research and the living implementation plan as decisions are made.
