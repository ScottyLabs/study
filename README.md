# CMU Study

Find and manage CMU study groups.

A Next.js app deployed by [kennel](https://git.cmu.dev/ScottyLabs/kennel).

## One-time setup

Install Nix or Lix and configure the ScottyLabs binary cache using the
[platform setup guide](https://docs.kennel.scottylabs.org/guides/local-development/).
Windows developers should use WSL2. For an existing Nix or Lix installation,
add these settings to `/etc/nix/nix.conf`, preserving any existing values:

```text
extra-substituters = https://cache.scottylabs.org
extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY=
```

Restart the Nix daemon after changing its configuration. On macOS, run
`sudo launchctl kickstart -k system/org.nixos.nix-daemon`; on a Linux or WSL2
installation using systemd, run `sudo systemctl restart nix-daemon`. These are
one-time machine setup steps, not commands to repeat for every shell.

See the [development guide](docs/development.md) for setup, services, tests,
hooks, and local database migration. Sign in to OpenBao before entering the
project shell:

```bash
nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
```

## Running the app

From the repository, enter the development shell and start the local services:

```bash
nix develop
pitchfork start --local
migrate
pnpm run dev
```

The shell installs the pinned Node.js and pnpm tools, resolves development
secrets, and installs dependencies on entry. Pnpm does not automatically approve
release-age exceptions; see the development guide if an install is blocked.
Pitchfork starts PostgreSQL and
Ricochet in the background. Use `pitchfork status` to inspect services,
`pitchfork logs postgres` for PostgreSQL logs, and `pitchfork stop --local` to
stop the services. Ricochet uses port 8090; if an older development session is
already using that port, stop the old session before starting these services.
Access to the CMU directory may require the campus network or VPN.

If the CMU directory is unreachable from your computer, you can skip the
student directory check for a local development session:

```bash
LOCAL_SKIP_DIRECTORY_CHECK=true pnpm run dev
```

This still requires a valid sign-in and an existing user with an Andrew ID.
It bypasses the eligibility check without changing stored eligibility. The
option only takes effect in development mode when `APP_URL` points to
`localhost`, `127.0.0.1`, or `::1`; it does not take effect for production
builds or deployments. Omit it to use the normal directory check. When using
the bypass, do not expose your development server to untrusted users.

## Tests

From `nix develop`, run:

| Command | Runs |
| --- | --- |
| `pnpm run test:unit` | Unit tests in `src/` and `test/unit/`; no PostgreSQL required. |
| `pnpm run test:integration` | Database-backed tests in `test/integration/`; uses a disposable local PostgreSQL database unless `DATABASE_URL_TEST` is set. |
| `pnpm run test:all` | Runs the unit suite, then the integration suite if unit tests pass. |

To use an existing dedicated test database, set `DATABASE_URL_TEST` when
invoking `pnpm run test:integration`. It must differ from `DATABASE_URL`;
never point it at a development, shared, or production database.

### Test placement

Tests are assigned to a suite by location. Use the following rule whenever
adding a new `*.test.*` file:

| Test type | Location | Requirements |
| --- | --- | --- |
| Unit | Beside its source under `src/`, or in `test/unit/` | Must not require PostgreSQL. Frontend, server, and utility tests all belong here when their external state is mocked. |
| Integration | `test/integration/` | Requires PostgreSQL and must use the disposable `DATABASE_URL_TEST` database. |

The directory-based commands discover new test files automatically. Do not add
test files directly under `test/`.

To stop a suite after its first failed test, append Vitest's `--bail=1` flag:

```bash
pnpm run test:unit --bail=1
pnpm run test:integration --bail=1
pnpm run test:all --bail=1
```

## Database

Pitchfork runs PostgreSQL on a Unix socket; the development shell exports
`DATABASE_URL`. There is no password or port to configure.

| Command | Does |
| --- | --- |
| `migrate` | applies pending migrations (`prisma migrate deploy`) |
| `migration` | creates a migration from schema changes (`prisma migrate dev`) |
| `studio` | opens Prisma Studio |

Deployed services migrate themselves on startup, so a migration ships with the
commit that needs it.

### Moving an existing local database

The new PostgreSQL cluster does not automatically reuse the old devenv data.
If you want to keep that data, first make a backup while using the old branch
and its running devenv database:

```bash
pg_dump --format=custom --file="$HOME/study-local-backup.dump" "$DATABASE_URL"
```

Keep the backup outside the repository. On the Kennel branch, enter `nix develop`
and run `pitchfork start --local`. Before running `migrate`, restore only into
the new **empty local** database:

```bash
pg_restore --exit-on-error --no-owner --no-privileges \
  --dbname="$DATABASE_URL" "$HOME/study-local-backup.dump"
migrate
```

Check that `DATABASE_URL` points to the new local database first. If it already
contains data, stop and investigate instead of restoring over it. Keep the old
database and backup until you have verified the new one. For a clean start,
skip the backup and restore and run `migrate` on the new database.

## Environment

Secrets live in OpenBao, declared in `secretspec.toml` and resolved per
environment by profile. Kennel supplies `DATABASE_URL`, `PORT`, and `APP_URL` at
runtime, so none of those are declared as secrets.

Study signs in with ScottyLabs Keycloak through Ricochet. The existing
`AUTH_SECRET` protects the short-lived sign-in flow cookie. Configure a separate
random 32-byte secret in OpenBao for each environment and keep it consistent
across that environment's running instances. Switching to this authentication
implementation requires users to sign in again; existing account links and user
data remain in place. Active
sessions are renewed for seven days, with renewal at most once a day.

PostHog analytics is optional locally. Without `NEXT_PUBLIC_POSTHOG_KEY`, the
app skips analytics captures. When configured, Next.js requires public analytics
settings at build time.

Only `src/env.js` may read the environment at runtime. Next inlines any direct
`process.env.FOO` at build time, so a value read that way in a component or
route handler is whatever it was during the build, not during the request.

OpenBao provides the shared development settings. If you use a local `.env` for
personal values, keep it private and check the configured provider precedence
before relying on it.

## Deployment and CI

The Forgejo `Test` workflow runs only when a pull request is opened, reopened,
or updated. It runs unit tests first and only starts the PostgreSQL integration
tests after they pass. It does not run again for ordinary branch pushes or when
a pull request is merged.

The shared `CI` workflow runs platform network and security checks. Nixbot
builds the Kennel manifest and hooks checks. Kennel uses those artifacts for
preview and production deployments; inspect the actual commit statuses and
preview before merging. A deployment can occur independently of the project
`Test` workflow, so configure the appropriate required checks for `main`.

## Project structure

- `src/app` contains Next.js routes and route layouts.

- `src/features/groups` contains study-group components, hooks, services, filters, and constants.

- `src/features/profile` contains profile components, hooks, services, and profile-specific types.

- `src/components` contains shared layout, provider, and UI components.

- `src/helpers` contains external integration helpers such as calendar/date utilities.

- `src/server/api` contains the Hono API application and route composition.

- `src/styles` contains global and component-level CSS.

- `flake.nix` declares the development shell and builds the deployable package.
