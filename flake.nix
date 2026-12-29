{
  description = "CMU Study";
  nixConfig = {
    extra-substituters = [ "https://cache.scottylabs.org" ];
    extra-trusted-public-keys = [
      "deploy-01.scottylabs.org-1:TtFRYjsx76lUXkCDvobNkTFZGOeLZFKTzdKX9oyiCcY="
    ];
  };
  inputs = {
    scottylabs.url = "git+https://git.cmu.dev/ScottyLabs/kennel";
    nixpkgs.follows = "scottylabs/nixpkgs";
    flake-parts.follows = "scottylabs/flake-parts";
  };
  outputs =
    inputs@{ flake-parts, ... }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      imports = [ inputs.scottylabs.flakeModules.default ];
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      perSystem =
        {
          pkgs,
          lib,
          system,
          helpers,
          ...
        }:
        let
          nodejs = pkgs.nodejs_24;
          engineCommit = "34ace0eb2704183d2c05b60b52fba5c43c13f303";

          engineTargets = {
            x86_64-linux = "debian-openssl-3.0.x";
            aarch64-linux = "linux-arm64-openssl-3.0.x";
          };

          engineHashes = {
            "debian-openssl-3.0.x" = {
              "libquery_engine.so.node" = "sha256-d+XWz9BbDSz/ZbycF64bA+bvm5pnaF7l5le/KTfRwUQ=";
              "schema-engine" = "sha256-coTYlofR4KTlbrygv9/NNUlnDp3tuCBUXb66LPAcKF8=";
            };
            "linux-arm64-openssl-3.0.x" = {
              "libquery_engine.so.node" = "sha256-cA/To5do7O6+OuxN1hbpfmJPStD+jV6IiJ3ARjjFjGQ=";
              "schema-engine" = "sha256-q9cVoz1oz7Ket8jdoSgIl8UIjTZXSOJlrJe1LETLEn8=";
            };
          };
          engineTarget = engineTargets.${system};

          fetchEngine =
            name:
            pkgs.fetchurl {
              url = "https://binaries.prisma.sh/all_commits/${engineCommit}/${engineTarget}/${name}.gz";
              hash = engineHashes.${engineTarget}.${name};
            };

          # nixpkgs ships prisma-engines 7.x, incompatible with the pinned 5.16 client
          prismaEngines = pkgs.stdenv.mkDerivation {
            pname = "prisma-engines";
            version = engineCommit;

            dontUnpack = true;
            nativeBuildInputs = [ pkgs.autoPatchelfHook ];
            buildInputs = [
              pkgs.openssl
              pkgs.stdenv.cc.cc.lib
            ];

            installPhase = ''
              runHook preInstall

              mkdir -p $out/lib $out/bin
              gzip -dc ${fetchEngine "libquery_engine.so.node"} > $out/lib/libquery_engine.node
              gzip -dc ${fetchEngine "schema-engine"} > $out/bin/schema-engine
              chmod +x $out/bin/schema-engine

              runHook postInstall
            '';
          };

          queryEngineLibrary = "${prismaEngines}/lib/libquery_engine.node";

          start = pkgs.writeShellScript "study-start" ''
            set -eu

            export HOSTNAME=127.0.0.1
            export PRISMA_QUERY_ENGINE_LIBRARY=${queryEngineLibrary}
            export PRISMA_SCHEMA_ENGINE_BINARY=${prismaEngines}/bin/schema-engine

            # kennel's socket url names no role, leaving peer auth to map the
            # unit's DynamicUser; prisma sends an empty user unless the url has one
            case "''${DATABASE_URL:-}" in
              postgresql:///*)
                export DATABASE_URL="postgresql://$(${pkgs.coreutils}/bin/id -un)@localhost/''${DATABASE_URL#postgresql:///}"
                ;;
            esac

            ${lib.getExe nodejs} "$1"/share/migrate/node_modules/prisma/build/index.js \
              migrate deploy --schema "$1"/share/migrate/schema/schema.prisma

            exec ${pkgs.bash}/bin/bash ${./scripts/run-packaged-server.sh} "$1" ${lib.getExe nodejs}
          '';

          study =
            (helpers.buildPnpmPackage {
              pname = "study";
              version = "0.1.0";
              src = lib.fileset.toSource {
                root = ./.;
                fileset = lib.fileset.unions [
                  ./package.json
                  ./pnpm-lock.yaml
                  ./pnpm-workspace.yaml
                  ./next.config.js
                  ./postcss.config.cjs
                  ./tailwind.config.ts
                  ./tsconfig.json
                  ./prisma
                  ./public
                  ./src
                ];
              };
            }).overrideAttrs
              (old: {
                nativeBuildInputs = old.nativeBuildInputs ++ [ pkgs.makeWrapper ];
                buildInputs = old.buildInputs ++ [ pkgs.openssl ];
                preBuild = old.preBuild + ''
                  node <<'NODE'
                  const fs = require('node:fs');
                  const { createRequire } = require('node:module');
                  const prismaPackage = require.resolve('prisma/package.json');
                  const fromPrisma = createRequire(prismaPackage);
                  const installed = fromPrisma('@prisma/engines-version').enginesVersion;
                  if (installed !== process.env.STUDYSTARTER_PRISMA_ENGINE_COMMIT) {
                    throw new Error(`Prisma engine mismatch: ''${installed}`);
                  }
                  const expected = new Set([
                    'prisma', '@prisma/engines', '@prisma/engines-version',
                    '@prisma/debug', '@prisma/fetch-engine', '@prisma/get-platform',
                  ]);
                  const found = new Set();
                  function visit(packagePath) {
                    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
                    if (found.has(pkg.name)) return;
                    if (!expected.has(pkg.name)) throw new Error(`Unpackaged Prisma dependency: ''${pkg.name}`);
                    found.add(pkg.name);
                    const resolveFromPackage = createRequire(packagePath);
                    for (const name of Object.keys(pkg.dependencies || {})) {
                      visit(resolveFromPackage.resolve(`''${name}/package.json`));
                    }
                  }
                  visit(prismaPackage);
                  for (const name of expected) {
                    if (!found.has(name)) throw new Error(`Stale Prisma package list: ''${name}`);
                  }
                  NODE
                  pnpm exec prisma generate
                '';
                env = {
                  STUDYSTARTER_PRISMA_ENGINE_COMMIT = engineCommit;
                  PRISMA_QUERY_ENGINE_LIBRARY = queryEngineLibrary;
                  PRISMA_SCHEMA_ENGINE_BINARY = "${prismaEngines}/bin/schema-engine";

                  # next build won't work without dummy env variables, unable to find way to fix this....
                  SERVER_URL = "http://localhost:3000";
                  BETTER_AUTH_URL = "http://localhost:3000";
                  OAUTH_RELAY_URL = "http://localhost:3000/api/auth/callback";
                  KEYCLOAK_URL = "http://localhost:8080";
                  KEYCLOAK_REALM = "build";
                  OIDC_CLIENT_ID = "build";
                  OIDC_CLIENT_SECRET = "build";
                  PROJECT_ADMIN_GROUP = "build";
                  ALLOWED_ORIGINS_REGEX = "^$";
                  DATABASE_URL = "postgresql://localhost:5432/build";
                  BETTER_AUTH_SECRET = "build";

                  # We need to find a general way to handle these kind of env vars, prolly hide them behind the backend
                  NEXT_PUBLIC_POSTHOG_KEY = "phc_IJNs9U2sDlLIoQgfTC5sq2sCSXL4HB0Er9AmGG0Aoqi"; # gitleaks:allow
                  NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";
                  NEXT_PUBLIC_CALENDAR_CLIENT_ID = "588552119886-3ro6nh2vgjslui03i19lfo9i6dj8mv2n.apps.googleusercontent.com";

                  NEXT_TELEMETRY_DISABLED = "1";
                };

                installPhase = ''
                  runHook preInstall
                  mkdir -p "$out/share/study" "$out/share/migrate/node_modules/@prisma"
                  cp -r .next/standalone/. "$out/share/study/"
                  cp -r .next/static "$out/share/study/.next/static"
                  cp -r public "$out/share/study/public"
                  cp -r prisma "$out/share/migrate/schema"
                  cp -rL node_modules/prisma "$out/share/migrate/node_modules/prisma"
                  for pkg in engines engines-version debug fetch-engine get-platform; do
                    path=$(${lib.getExe nodejs} -e 'const {createRequire} = require("node:module"); const fromPrisma = createRequire(require.resolve("prisma/package.json")); console.log(fromPrisma.resolve(`@prisma/''${process.argv[1]}/package.json`));' "$pkg")
                    cp -rL "$(dirname "$path")" "$out/share/migrate/node_modules/@prisma/$pkg"
                  done
                  while IFS= read -r libdir; do
                    addAutoPatchelfSearchPath "$libdir"
                  done < <(find "$out/share/study" -type f -name 'libvips-cpp.so*' -exec dirname {} \; | sort -u)
                  autoPatchelf "$out/share/study"
                  makeWrapper ${start} "$out/bin/study" --add-flags "$out" \
                    --prefix PATH : ${
                      lib.makeBinPath [
                        pkgs.coreutils
                        pkgs.findutils
                      ]
                    }
                  runHook postInstall
                '';
                meta = {
                  description = "Study";
                  mainProgram = "study";
                  platforms = lib.platforms.linux;
                };
              });
        in
        {
          scottylabs = {
            project.name = "study";
            node.enable = true;
            postgres.enable = true;
            shell = {
              exports = lib.mkAfter ''
                case "''${DATABASE_URL:-}" in
                  postgresql:///*)
                    export DATABASE_URL="postgresql://$(id -un)@localhost/''${DATABASE_URL#postgresql:///}"
                    ;;
                esac
              '';
              scripts = {
                migration = "exec pnpm exec prisma migrate dev \"$@\"";
                migrate = "exec pnpm exec prisma migrate deploy \"$@\"";
                studio = "exec pnpm exec prisma studio \"$@\"";
              };
            };
            ricochet = {
              enable = true;
              appUrl = "http://localhost:3000";
            };
            hooksCheck.skip = [ "vitest" ];
            hooksCheck.setup = lib.mkIf (system == "x86_64-linux") (
              lib.mkAfter ''
                export PRISMA_QUERY_ENGINE_LIBRARY=${queryEngineLibrary}
                export PRISMA_SCHEMA_ENGINE_BINARY=${prismaEngines}/bin/schema-engine
                export APP_URL=http://localhost:3000
                export KEYCLOAK_URL=http://localhost:8080 KEYCLOAK_REALM=check
                export OIDC_CLIENT_ID=check OIDC_CLIENT_SECRET=check
                export OAUTH_RELAY_URL=http://localhost:3000/api/auth/callback
                export PROJECT_ADMIN_GROUP=check ALLOWED_ORIGINS_REGEX='^$'
                export BETTER_AUTH_SECRET=check
                node_modules/.bin/prisma generate
              ''
            );
          };
          # Temporary until the dedicated lint/format and tsrs cleanup work.
          pre-commit.settings.hooks = {
            oxlint.enable = lib.mkForce false;
            treefmt.enable = lib.mkForce false;
            tsrs = {
              name = lib.mkForce "TypeScript (project compiler)";
              entry = lib.mkForce (
                toString (
                  pkgs.writeShellScript "study-typecheck" ''
                    set -eu
                    node_modules/.bin/next typegen
                    exec node_modules/.bin/tsc --noEmit
                  ''
                )
              );
            };
            block-ai-slop.excludes = [ "^AGENTS\\.md$" ];
            vitest.entry = lib.mkForce (
              toString (
                pkgs.writeShellScript "study-unit-tests" ''
                  exec node_modules/.bin/vitest run src test/unit
                ''
              )
            );
          };
          packages = lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux { prisma-engines = prismaEngines; };
          services = lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
            web = {
              package = study;
              customDomain = "cmustudy.com";
            };
          };
        };
    };
}
