# Development setup

This guide walks through a new Study development environment and the commands
used after setup. Study uses ScottyLabs' Kennel environment: Lix/Nix supplies
pinned tools, OpenBao supplies shared development secrets, Pitchfork starts
PostgreSQL and the Ricochet sign-in relay, and pnpm manages JavaScript
packages. You do not need a separate Node, pnpm, PostgreSQL, or Docker install. See the [ScottyLabs local-development guide](https://docs.kennel.scottylabs.org/guides/local-development/)
for the platform's instructions.

The project flake targets Apple Silicon macOS (`aarch64-darwin`) and x86-64 or
ARM64 Linux. Windows development uses WSL2 and runs Linux commands inside
Ubuntu. Intel macOS is not currently a flake target; contact a lead before
using it. Real setup has not yet been verified on every supported architecture.

## Before you start

You need a [Forgejo account](https://git.cmu.dev/), permission to access the
Study repository and its development secrets in OpenBao, and a browser for
ScottyLabs sign-in. Ask a team lead if access is missing. You also need an
editor; [VS Code](https://learn.microsoft.com/en-us/contribute/content/get-started-setup-tools#install-visual-studio-code)
is one option.

### Forgejo access and SSH

Run these commands in the terminal where you will clone and develop. On Windows,
that means the Ubuntu terminal inside WSL, not PowerShell. First check for an
existing public key:

```bash
ls ~/.ssh/*.pub
```

If you have no key, generate one. Accept the default file path and choose a
passphrase when prompted. Do not overwrite an existing key you want to keep.

```bash
ssh-keygen -t ed25519
```

Display the **public** key and copy its entire line. If you chose a different
key filename, use that `.pub` file instead:

```bash
cat ~/.ssh/id_ed25519.pub
```

Sign in to Forgejo, open [SSH key settings](https://git.cmu.dev/user/settings/keys),
choose **Add key**, and paste the public key. Never share the private key
(the file without `.pub`). Test the connection:

```bash
ssh -T git@ssh.cmu.dev
```

A message identifying your Forgejo account and saying shell access is not
provided indicates authentication worked; SSH may exit nonzero for this test.
If the connection hangs or fails, see [troubleshooting](#troubleshooting).
The clone URL below is Forgejo's SSH URL for Study.

Set your Git commit name and email if you have not already. Replace the example
values with your own name and email before running these commands:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## macOS and Linux

1. Open Terminal. On macOS, check for Apple's Command Line Tools:

   ```bash
   xcode-select -p
   ```

   If they are missing, run `xcode-select --install` and finish the installer.
   On Ubuntu Linux, install Git and curl:

   ```bash
   sudo apt update
   sudo apt install -y git curl ca-certificates nano
   ```

   On another Linux distribution, use its package manager to install Git,
   curl, and CA certificates. Complete [Forgejo access and SSH](#forgejo-access-and-ssh).

2. If you do not already have Nix or Lix, install [Lix](https://lix.systems/install/)
   with the cache settings recommended by ScottyLabs:

   ```bash
   curl -sSf -L https://install.lix.systems/lix | sh -s -- install \
     --extra-conf "extra-substituters = https://cache.scottylabs.org" \
     --extra-conf "extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY="
   ```

   Follow the prompts and open a new terminal. If Nix or Lix is already
   installed, follow [existing installation](#existing-nix-or-lix-installation)
   instead of installing another copy. Check that Lix/Nix and the cache work:

   ```bash
   nix --version
   nix config show substituters
   nix config show trusted-public-keys
   ```

   The outputs should include `https://cache.scottylabs.org` and the
   `deploy-01.scottylabs.org-1:` key. If not, follow the cache instructions
   below. The first shell entry can take time while packages download.

3. Clone Study, sign in to OpenBao, and complete the browser prompts:

   ```bash
   git clone ssh://git@ssh.cmu.dev/ScottyLabs/study.git
   cd study
   nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
   ```

4. From the checkout, enter the shell, verify dependency installation, start
   the local services, apply migrations, and start the app:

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

   Keep the terminal open. Visit `http://localhost:3000`,
   sign in, and create your local profile if prompted. See
   [daily development](#daily-development) for subsequent sessions.

## Windows with WSL2

1. Follow Microsoft's [WSL installation guide](https://learn.microsoft.com/en-us/windows/wsl/install).
   In **PowerShell as Administrator**, install Ubuntu:

   ```powershell
   wsl --install -d Ubuntu
   ```

   Restart Windows if prompted. Open Ubuntu from the Start menu and create its
   Linux username and password. If WSL is already installed, check the distro's
   version in PowerShell:

   ```powershell
   wsl --list --verbose
   ```

   Ubuntu must show version 2. Follow Microsoft's guide if it is missing or
   requires upgrading.

2. Open the **Ubuntu terminal**. Install the prerequisites and check whether
   systemd is running:

   ```bash
   sudo apt update
   sudo apt install -y git curl ca-certificates nano
   ps -p 1 -o comm=
   ```

   If the last command does not print `systemd`, edit the WSL configuration:

   ```bash
   sudo nano /etc/wsl.conf
   ```

   Add the following settings, or add `systemd=true` to an existing `[boot]`
   section. Preserve any other settings. Save with Ctrl+O, press Enter, and
   exit with Ctrl+X.

   ```ini
   [boot]
   systemd=true
   ```

   Close Ubuntu. In **PowerShell**, run the following; it stops all running
   WSL distributions, so save their work first:

   ```powershell
   wsl --shutdown
   ```

   Reopen Ubuntu and repeat `ps -p 1 -o comm=`; it should print `systemd`.
   See Microsoft's [systemd instructions](https://learn.microsoft.com/en-us/windows/wsl/systemd)
   if it does not.

3. In Ubuntu, complete [Forgejo access and SSH](#forgejo-access-and-ssh). Install
   [Lix](https://lix.systems/install/) and the ScottyLabs cache inside Ubuntu:

   ```bash
   curl -sSf -L https://install.lix.systems/lix | sh -s -- install \
     --extra-conf "extra-substituters = https://cache.scottylabs.org" \
     --extra-conf "extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY="
   ```

   If Nix or Lix is already installed, use [existing installation](#existing-nix-or-lix-installation)
   instead. After installing, close and reopen Ubuntu, then check:

   ```bash
   nix --version
   nix config show substituters
   nix config show trusted-public-keys
   ```

   Confirm that the cache URL and `deploy-01.scottylabs.org-1:` key appear.

4. Keep the repository in the Linux filesystem, not under `/mnt/c`. From the
   Ubuntu terminal, clone it and sign in to OpenBao:

   ```bash
   cd ~
   git clone ssh://git@ssh.cmu.dev/ScottyLabs/study.git
   cd study
   nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
   ```

   Complete the browser prompts. If using VS Code, follow Microsoft's
   [VS Code and WSL setup guide](https://learn.microsoft.com/en-us/windows/wsl/tutorials/wsl-vscode)
   to install VS Code on Windows and the WSL extension, then open this Linux
   checkout from the Ubuntu terminal:

   ```bash
   code .
   ```

5. Still in Ubuntu, enter the shell and start the app:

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
   Sign in and create your local profile if prompted. Run the same development
   commands from Ubuntu on future days.

## Existing Nix or Lix installation

Do not reinstall over an existing Nix or Lix installation. The platform uses
flakes and the ScottyLabs binary cache. Open the daemon's configuration without
removing other settings:

```bash
sudo nano /etc/nix/nix.conf
```

Add these lines if they are not already present. Merge with existing settings
rather than replacing other trusted keys or substituters:

```text
extra-substituters = https://cache.scottylabs.org
extra-trusted-public-keys = deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY=
extra-experimental-features = nix-command flakes
```

Save and exit. Restart the daemon for your operating system:

```bash
# macOS
sudo launchctl kickstart -k system/org.nixos.nix-daemon
```

```bash
# Linux or WSL2 using systemd
sudo systemctl restart nix-daemon
```

For Nix installations using a different daemon or configuration mechanism,
follow that installer's instructions. Verify the effective settings:

```bash
nix --version
nix config show substituters
nix config show trusted-public-keys
nix config show experimental-features
```

The cache URL, key, `nix-command`, and `flakes` should appear. The daemon must
also trust the key; if a download says it is not signed by a trusted key,
recheck the daemon's configuration and restart it. The platform guide has more
[cache troubleshooting](https://docs.kennel.scottylabs.org/guides/local-development/).

## Daily development

Open a terminal in the checkout. On Windows, use the Ubuntu terminal. If the
OpenBao login has expired, sign in again:

```bash
nix run git+https://git.cmu.dev/ScottyLabs/kennel#login
```

Then enter the shell and run the app:

```bash
nix develop
```

After the development shell prompt appears, run:

```bash
pnpm install --frozen-lockfile
pitchfork start --local
migrate
pnpm run dev
```

The shell resolves the `dev` secrets, installs Git hooks and dependencies, and
provides Node and pnpm. The explicit frozen install confirms that dependencies
match the committed lockfile even if automatic installation emitted a warning.
Pitchfork starts PostgreSQL and the local Ricochet relay; `migrate` applies
pending migrations. Open `http://localhost:3000`.
Keep this terminal open while the app runs.

PostHog analytics is off locally by default. To test it, edit the ignored
`public/_kennel/env.local.json` file created by `pnpm run dev`, using a public
project key and host for a test project:

```json
{
  "PUBLIC_POSTHOG_KEY": "your-test-project-key",
  "PUBLIC_POSTHOG_HOST": "your-test-project-host"
}
```

Replace both placeholders with your test project's values; the host must be an
HTTP or HTTPS URL. Refresh the browser after changing the file. Set it to `{}` to disable analytics;
the dev command preserves existing contents. Do not put personal API keys or
other secrets in this browser-readable file. Production uses Kennel's public
configuration, while PR previews have analytics disabled.

To inspect or stop services, stop the Next server with Ctrl+C, then run:

```bash
pitchfork status
pitchfork logs postgres
```

The logs command follows output; press Ctrl+C to stop viewing logs. When done:

```bash
pitchfork stop --local
exit
```

`exit` leaves the Nix shell. PostgreSQL data persists between sessions. The
shell also supplies these database commands:

```bash
migrate
migration
studio
```

`migrate` applies pending migrations. `migration` creates and applies a
migration after a schema change. `studio` opens Prisma Studio. Review and commit
migration files with the schema change; do not run destructive reset commands
against shared or production databases. To retain data from the former devenv
setup, follow the opt-in [local database migration instructions](../README.md#moving-an-existing-local-database).

## Tests and checks

From the development shell, choose one or run both suites:

```bash
pnpm run test:unit
pnpm run test:integration
pnpm run test:all
```

Unit tests do not require PostgreSQL. Integration tests normally create,
migrate, and destroy a disposable local PostgreSQL cluster. If
`DATABASE_URL_TEST` is set, it must identify a dedicated test database distinct from `DATABASE_URL`; never use a development, shared, or production database. For example, stop unit tests after the first failure with:

```bash
pnpm run test:unit --bail=1
```

For typechecking and the shared network/security checks:

```bash
pnpm exec next typegen
pnpm exec tsc --noEmit
nix run .#ci
```

The shared CI command checks links and runs OSV and Semgrep; it needs network
access. Local Git hooks are installed when entering the shell and enforce
checks including unit tests and typechecking when applicable, plus a
Conventional Commit message such as `fix: handle empty search results`.
Kennel's oxlint and formatting hooks are temporarily disabled until the planned
cleanup. Forgejo's separate PR workflow runs unit tests then integration tests;
check all PR statuses and the preview before merging.

## Troubleshooting

- **SSH hangs or is denied:** confirm your public key is registered in Forgejo, the repository access was granted, and you are using `ssh.cmu.dev`. Test with `ssh -T git@ssh.cmu.dev`. A network or VPN can block SSH even if the website loads; contact a lead if necessary. HTTPS access and authentication depend on Forgejo configuration; do not place a token in a repository URL.
- **OpenBao or missing environment settings:** rerun the OpenBao login command in [daily development](#daily-development), then leave and re-enter `nix develop`. Ask a lead to confirm your project access and development secrets. Do not paste secrets into issues, logs, or chat.
- **A package is too new or installation warns:** pnpm's strict release-age
  policy prevents silent exceptions. Wait until the package is old enough, or
  discuss an explicit exception with the team. Run `pnpm install --frozen-lockfile`
  successfully before relying on installed dependencies. Dependency install
  scripts follow the reviewed policy in `pnpm-workspace.yaml`.
- **Login hangs at the CMU directory:** try the campus network or VPN. If it
  remains unreachable, stop the app and start it with:

  ```bash
  LOCAL_SKIP_DIRECTORY_CHECK=true pnpm run dev
  ```

  The option only works in development with a loopback `APP_URL`, still requires
  sign-in and an Andrew ID, and does not change stored eligibility. Do not expose
  a server using the bypass to untrusted users.
- **Ricochet cannot start:** it uses local port 8090. On macOS or Linux, inspect
  the listener with `lsof -nP -iTCP:8090 -sTCP:LISTEN` if `lsof` is installed.
  Stop an old development session only if you recognize it, then retry
  `pitchfork start --local`.
- **Calendar is unavailable:** the dev profile needs the Calendar OAuth client
  ID, client secret, and token encryption key configured together. Ask a lead to
  check the OpenBao development configuration and Google OAuth permissions;
  do not create or rotate shared secrets yourself without coordination.
