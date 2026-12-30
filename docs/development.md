# Development setup

This guide describes Study's Nix, Pitchfork, and pnpm development workflow.
For platform-wide instructions and troubleshooting, see the
[ScottyLabs local development guide](https://docs.kennel.scottylabs.org/guides/local-development/).
On Windows, use WSL2; run the commands below inside the WSL Linux environment.

## One-time machine setup

Install Nix or Lix using the platform guide. Configure the ScottyLabs binary
cache for the Nix daemon; otherwise the first shell may compile platform tools
locally. For an existing installation, add or merge these values in
`/etc/nix/nix.conf`, preserving other configured caches and keys:

```text
extra-substituters = https://cache.scottylabs.org
extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY=
```

Restart the daemon after changing its configuration:

```bash
# macOS
sudo launchctl kickstart -k system/org.nixos.nix-daemon

# Linux or WSL2 with systemd
sudo systemctl restart nix-daemon
```

For installations without systemd, follow the platform's daemon instructions.
Check that the values are listed by `nix config show substituters` and
`nix config show trusted-public-keys`. Configure the daemon once per machine;
you do not need to repeat these commands on each shell entry.

Log in to OpenBao for development secrets:

```bash
nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
```

Secrets belong in OpenBao or an appropriately private local configuration;
never commit credentials or put them in the Nix store.

## Start and stop development

From the checkout:

```bash
nix develop
pitchfork start --local
migrate
pnpm run dev
```

The shell supplies Node and pnpm, installs dependencies on entry, resolves the
development secrets, and installs Git hooks. Pitchfork manages the local
PostgreSQL and Ricochet services. Run `pitchfork status`, `pitchfork logs postgres`, or `pitchfork stop --local` as needed. Ricochet uses the fixed port
8090\. If starting it reports that the address is already in use, inspect it with
`lsof -nP -iTCP:8090 -sTCP:LISTEN` and stop the old development session only
if you recognize it. The app's directory-based eligibility check may also
require access to the CMU network or VPN.

If the directory is unreachable, a local development session can temporarily
skip that check with `LOCAL_SKIP_DIRECTORY_CHECK=true pnpm run dev`. Sign-in
and an Andrew ID are still required. The bypass is limited to development with
a loopback `APP_URL`, and does not change stored eligibility. Do not expose a
development server using the bypass to untrusted users.

The shell commands `migration`, `migrate`, and `studio` run Prisma migration
generation, deployment of pending migrations, and Prisma Studio respectively.
A clean frozen dependency install can be checked with `pnpm install --frozen-lockfile`. The project's own Prisma generation runs after installation;
dependency lifecycle scripts follow the reviewed policy in `pnpm-workspace.yaml`.

Pnpm's strict release-age setting prevents silently adding exceptions for
newly published packages. If a package is too new, wait for the age requirement
or explicitly review the exception before approving it. If pnpm warns that an
automatic install failed, do not assume commands are using the intended lockfile;
run a successful `pnpm install --frozen-lockfile` before relying on them.

## Tests and checks

From `nix develop`:

```bash
pnpm run test:unit
pnpm run test:integration
pnpm run test:all
pnpm exec next typegen
pnpm exec tsc --noEmit
```

Unit tests do not need PostgreSQL. Integration tests normally create, migrate,
and destroy their own disposable PostgreSQL cluster. If `DATABASE_URL_TEST` is
provided, it must identify a dedicated test database distinct from
`DATABASE_URL`; never use a development, shared, or production database.
Append `--bail=1` to a test command to stop on the first failure.

The local Git hooks retain the project's unit tests and typecheck. Kennel's
oxlint and formatting hooks are temporarily disabled until the planned cleanup;
other enabled hooks still run. The `Test` workflow runs unit and integration
jobs, while shared CI and nixbot run platform checks. Inspect their actual
statuses and the preview before merging.

## Existing local database

Kennel creates a new local PostgreSQL cluster; it does not automatically reuse
the old devenv data. If you want to keep that data, follow the opt-in backup and
restore instructions in the [README](../README.md#moving-an-existing-local-database).
Keep the old database and backup until you verify the new one. For a clean
start, start the new services and run `migrate` without restoring a backup.
