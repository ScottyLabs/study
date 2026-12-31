# CMU Study

Find and manage CMU study groups.

A Next.js app deployed by [kennel](https://git.cmu.dev/ScottyLabs/kennel).

## Set up and run Study

Study uses the ScottyLabs Kennel development environment: Lix/Nix provides
Node.js, pnpm, PostgreSQL, and the other tools; OpenBao provides the shared
`dev` secrets; and Pitchfork runs the local database and sign-in relay. You do
not need to install Node, pnpm, PostgreSQL, or Docker separately.

The checked-in flake targets Apple Silicon macOS and x86-64/ARM64 Linux. Windows developers use WSL2. Intel macOS is not currently a supported flake target. The sections below use the platform-recommended Lix installer. If Nix or Lix is already installed, do not install a second copy; follow the existing-install steps in the [development guide](docs/development.md#existing-nix-or-lix-installation).

### macOS and Linux

1. Obtain a [ScottyLabs Forgejo account](https://git.cmu.dev/), project and
   OpenBao access from a lead, and an SSH key registered with Forgejo. On macOS, Git and `curl` are available through Apple's Command Line Tools. On macOS, install them if needed:

   ```bash
   xcode-select --install
   ```

   Complete the installer prompts. On Ubuntu Linux, install the prerequisites:

   ```bash
   sudo apt update
   sudo apt install -y git curl ca-certificates nano
   ```

   Other Linux distributions can install Git and curl with their package
   manager. Follow [SSH setup](#forgejo-ssh-setup) before cloning.
   Configure your editor if desired; for example, follow Microsoft's
   [VS Code installation instructions](https://learn.microsoft.com/en-us/contribute/content/get-started-setup-tools#install-visual-studio-code).

2. Install [Lix](https://lix.systems/install/) with the ScottyLabs binary cache as described in the [platform guide](https://docs.kennel.scottylabs.org/guides/local-development/):

   ```bash
   curl -sSf -L https://install.lix.systems/lix | sh -s -- install \
     --extra-conf "extra-substituters = https://cache.scottylabs.org" \
     --extra-conf "extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY="
   ```

   Follow the installer prompts and open a new terminal when it finishes.
   Verify the install and cache settings:

   ```bash
   nix --version
   nix config show substituters
   nix config show trusted-public-keys
   ```

   The last two commands should list `https://cache.scottylabs.org` and the
   `deploy-01.scottylabs.org-1:` key. If they do not, follow the
   [cache troubleshooting steps](docs/development.md#existing-nix-or-lix-installation).

3. Clone the repository and sign in to OpenBao. The SSH address below is the
   clone URL provided by Forgejo:

   ```bash
   git clone ssh://git@ssh.cmu.dev/ScottyLabs/study.git
   cd study
   nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
   ```

   Complete the browser sign-in. If SSH or OpenBao access fails, see the
   [development guide](docs/development.md#troubleshooting).

4. From the repository, enter the shell and start Study:

   ```bash
   nix develop
   ```

   Wait for the development shell prompt, then run:

   ```bash
   pnpm install --frozen-lockfile
   pitchfork start --local
   migrate
   pnpm run dev
   ```

   Leave this terminal running and open `http://localhost:3000`
   in your browser. Sign in with ScottyLabs and create your local profile if
   prompted. On later days, repeat step 4 from the repository; sign in to
   OpenBao again if the token has expired. See
   [daily development](docs/development.md#daily-development) for stopping
   services and additional commands.

### Windows with WSL2

1. Install [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) and
   Ubuntu. Open **PowerShell as Administrator**, run the command below, restart Windows when prompted, then open Ubuntu from the Start menu and create its Linux username and password:

   ```powershell
   wsl --install -d Ubuntu
   ```

   If WSL is already installed, use `wsl --list --verbose` in PowerShell to
   check that Ubuntu uses version 2. Use the Microsoft guide to install or
   upgrade a distribution if necessary.

2. In the **Ubuntu terminal**, install Git and curl. Run the commands below in
   Ubuntu unless a step explicitly says PowerShell:

   ```bash
   sudo apt update
   sudo apt install -y git curl ca-certificates nano
   ```

   Check whether systemd is running:

   ```bash
   ps -p 1 -o comm=
   ```

   If the result is not `systemd`, open the WSL configuration:

   ```bash
   sudo nano /etc/wsl.conf
   ```

   Add the following, or add `systemd=true` to an existing `[boot]` section.
   Preserve other settings; save with Ctrl+O, press Enter, then exit with Ctrl+X:

   ```ini
   [boot]
   systemd=true
   ```

   Close Ubuntu. In **PowerShell**, run the following to restart WSL. This stops
   all WSL distributions, so save their work first:

   ```powershell
   wsl --shutdown
   ```

   Reopen Ubuntu and rerun `ps -p 1 -o comm=` to confirm it prints `systemd`.
   See Microsoft's [WSL systemd instructions](https://learn.microsoft.com/en-us/windows/wsl/systemd)
   if needed. Keep the checkout in your Ubuntu home directory rather than
   under `/mnt/c`. If you use VS Code, follow Microsoft's
   [VS Code and WSL setup guide](https://learn.microsoft.com/en-us/windows/wsl/tutorials/wsl-vscode)
   to install VS Code on Windows and its WSL extension.

3. Get Forgejo and OpenBao access and register an SSH key generated **inside
   Ubuntu**; see [SSH setup](#forgejo-ssh-setup). Then
   install Lix and the ScottyLabs cache inside Ubuntu:

   ```bash
   curl -sSf -L https://install.lix.systems/lix | sh -s -- install \
     --extra-conf "extra-substituters = https://cache.scottylabs.org" \
     --extra-conf "extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY="
   ```

   Follow the prompts, close and reopen Ubuntu, and verify:

   ```bash
   nix --version
   nix config show substituters
   nix config show trusted-public-keys
   ```

   Confirm that the cache URL and `deploy-01.scottylabs.org-1:` key appear.

4. Still in Ubuntu, clone into your Linux home directory, sign in to OpenBao,
   and complete the browser prompts:

   ```bash
   cd ~
   git clone ssh://git@ssh.cmu.dev/ScottyLabs/study.git
   cd study
   nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
   ```

5. In the same Ubuntu terminal, enter the development shell and start the app:

   ```bash
   nix develop
   ```

   Wait for the development shell prompt, then run:

   ```bash
   pnpm install --frozen-lockfile
   pitchfork start --local
   migrate
   pnpm run dev
   ```

   Open `http://localhost:3000` in a Windows browser.
   Sign in and create your local profile if prompted. On later days, repeat
   step 5 from the checkout; sign in to OpenBao again if needed.

### Forgejo SSH setup

Run these commands in the terminal you will use for development. On Windows,
first install WSL and open Ubuntu, then run them inside Ubuntu. Check for an
existing public SSH key:

```bash
ls ~/.ssh/*.pub
```

If there is no key, create one. Accept the default path and choose a passphrase; do not overwrite an existing key you want to keep:

```bash
ssh-keygen -t ed25519
```

Display the public key and copy its entire line. If you selected a different
filename, use that `.pub` file:

```bash
cat ~/.ssh/id_ed25519.pub
```

Sign in to Forgejo, open [SSH key settings](https://git.cmu.dev/user/settings/keys), select **Add key**, and paste the public key. Do not share the private key. Test the connection:

```bash
ssh -T git@ssh.cmu.dev
```

An authenticated message saying shell access is not provided is expected;
the test may exit nonzero. For Git commit identity and troubleshooting, see
the [detailed SSH instructions](docs/development.md#forgejo-access-and-ssh).

### Already have Nix or Lix?

Do not install a second copy. Edit the existing daemon configuration:

```bash
sudo nano /etc/nix/nix.conf
```

Add these settings if they are missing; preserve and merge any existing cache,
key, and experimental-feature settings:

```text
extra-substituters = https://cache.scottylabs.org
extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY=
extra-experimental-features = nix-command flakes
```

Save the file and restart the daemon using the command for your system:

```bash
# macOS
sudo launchctl kickstart -k system/org.nixos.nix-daemon
```

```bash
# Linux or WSL2 with systemd
sudo systemctl restart nix-daemon
```

Verify the cache URL, key, and both `nix-command` and `flakes` are listed:

```bash
nix config show substituters
nix config show trusted-public-keys
nix config show experimental-features
```

For other daemon setups, see
[existing-install troubleshooting](docs/development.md#existing-nix-or-lix-installation).

### Daily use and troubleshooting

Run commands after `nix develop` in the same terminal. The shell loads `dev`
secrets, installs Git hooks, and provides the project tools. `pitchfork start --local` starts PostgreSQL and the Ricochet login relay; `migrate` applies
pending migrations to the local database. Stop the Next server with Ctrl+C, then run `pitchfork stop --local` and `exit` to stop services and leave the shell.

If login hangs while checking the CMU directory, try the campus network or VPN. If the directory remains unreachable, start the app locally with:

```bash
LOCAL_SKIP_DIRECTORY_CHECK=true pnpm run dev
```

This still requires valid sign-in and a user with an Andrew ID. It
bypasses the student eligibility check without changing stored eligibility and
only works in development with a loopback `APP_URL`. Do not expose a dev server using the bypass to untrusted users. See the [development guide](docs/development.md) for service logs, access troubleshooting, Calendar setup, and test details.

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

Keep the backup outside the repository. On the Kennel branch, enter `nix develop` and run `pitchfork start --local`. Before running `migrate`, restore only into the new **empty local** database:

```bash
pg_restore --exit-on-error --no-owner --no-privileges \
  --dbname="$DATABASE_URL" "$HOME/study-local-backup.dump"
migrate
```

Check that `DATABASE_URL` points to the new local database first. If it already contains data, stop and investigate instead of restoring over it. Keep the old database and backup until you have verified the new one. For a clean start, skip the backup and restore and run `migrate` on the new database.

## Environment

Secrets live in OpenBao, declared in `secretspec.toml` and resolved per
environment by profile. Kennel supplies `DATABASE_URL`, `PORT`, and `APP_URL` at runtime, so none of those are declared as secrets.

Study signs in with ScottyLabs Keycloak through Ricochet. The existing
`AUTH_SECRET` protects the short-lived sign-in flow cookie. Configure a separate random 32-byte secret in OpenBao for each environment and keep it consistent across that environment's running instances. Switching to this authentication implementation requires users to sign in again; existing account links and user data remain in place. Active sessions are renewed for seven days, with renewal at most once a day.

PostHog analytics is disabled by default locally and in PR previews. Production
reads its public project key and host from Kennel's `/_kennel/env.json` after
the page opens; events before initialization may be missed. These values are
browser-readable and must never contain personal API keys or secrets.

To opt in locally, first run `pnpm run dev` once to create the ignored
`public/_kennel/env.local.json` file. Edit it to contain the public key and host
for a PostHog project intended for testing, then refresh the page:

```json
{
  "PUBLIC_POSTHOG_KEY": "your-test-project-key",
  "PUBLIC_POSTHOG_HOST": "your-test-project-host"
}
```

Replace both placeholders with your test project's values; the host must be an
HTTP or HTTPS URL. Use `{}` to disable local analytics again. The file is not overwritten on later
starts. Sending local activity to the production project would mix test events
into production analytics.

Server configuration is validated in `src/env.js`. Browser-facing PostHog
configuration is loaded at runtime rather than inlined by Next at build time.

OpenBao provides the shared development settings. If you use a local `.env` for personal values, keep it private and check the configured provider precedence before relying on it.

## Deployment and CI

The Forgejo `Test` workflow runs only when a pull request is opened, reopened,
or updated. It runs unit tests first and only starts the PostgreSQL integration tests after they pass. It does not run again for ordinary branch pushes or when a pull request is merged.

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
