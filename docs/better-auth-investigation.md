# Better Auth security and migration investigation

Research as of December 29, 2026. Branch `investigate-better-auth` starts at
`origin/main` (`e93531b`). The separate Kennel checkpoint remains on
`research-kennel-migration` (`ac2e323`). This branch makes no authentication
or dependency changes. Results below describe temporary npm prototypes, not a
finished migration or the Kennel pnpm lockfile.

## Decisions and constraints

- Keep ScottyLabs Keycloak and Ricochet for identity and the callback relay.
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

ScottyLabs' [Kennel feature guide](https://docs.kennel.scottylabs.org/guides/features.html)
documents Keycloak OIDC clients, Ricochet, the service callback URL, and
environment configuration; it does not name a required JavaScript auth
library. Its [Tartan Vote authentication documentation](https://docs.scottylabs.org/tartan-vote/crates/voting-app/auth.html)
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

## Options for the lead

| Option | Benefits | Costs and open questions |
| --- | --- | --- |
| A. Investigate and implement a supported Better Auth 1.7 update, if Ricochet integration can be proven. | Retains the existing library and most of its integration; prototype removes all current Better Auth matches and the Kysely match. Keeps Keycloak and Ricochet. | Requires solving the relay/API and callback changes, reviewing the `defu` resolution, checking data/schema and real sessions, and testing real logins. The prototype does not yet build. |
| B. Use 1.6 temporarily while researching the long-term path. | Smaller initial API change in the prototype; existing typecheck and tests pass. | Leaves multiple findings and introduces a newly reported advisory match. Real sign-in remains unverified; may require a second migration soon. A release tag alone does not establish long-term maintenance. |
| C. Replace Better Auth with Auth.js, retaining Keycloak and Ricochet. | Auth.js documents a Keycloak provider and Prisma integration; an option if the supported Better Auth relay integration proves unsuitable. | Requires rewriting session and sign-in integration, mapping existing account and user records, and proving Ricochet compatibility and rollback. Auth.js is also maintained by the Better Auth team, which recommends Better Auth for new projects; it is not an independent maintenance path. |
| D. Use `openid-client` with an application-owned session integration, as PR #103 proposes. | Uses an established OIDC library, fits Study's narrower requirements, and has an existing reference for Keycloak/Ricochet. | Study owns more session, callback, account-linking and maintenance work. PR #103's integration, migration, rollback and real Ricochet flow remain unverified and need a focused review and tests. |
| E. Retain 1.5.6 temporarily while researching. | No immediate auth migration or user disruption. | Leaves the existing flagged versions in place and may block security checks. Only a time-limited risk decision after applicability and deployment are reviewed; not a long-term fix. |

Recommendation: investigate A first, without committing to it. Establish a
documented, supported Ricochet-compatible flow and real sign-in before deciding
whether to implement the update. If that cannot be established, compare a
concrete Auth.js prototype and its data migration with the other options. The
lead chooses the design; none of these experiments authorizes a production
change or a security-check exception.

Compare the PR #103 option directly with Better Auth 1.7 during research. Do
not infer that one is safer from its package count or scanner matches alone;
compare verified behavior, migration/rollback, ongoing maintenance and the
scope of Study-owned security-sensitive code.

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
