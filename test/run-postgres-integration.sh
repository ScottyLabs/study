#!/usr/bin/env bash

set -euo pipefail

locked_prisma_engine_commit="$(node -e '
  const { createRequire } = require("node:module");
  const fromPrisma = createRequire(require.resolve("prisma/package.json"));
  console.log(fromPrisma("@prisma/engines-version").enginesVersion);
')"

if [ -n "${STUDYSTARTER_PRISMA_ENGINE_COMMIT:-}" ] && [ "${locked_prisma_engine_commit}" != "${STUDYSTARTER_PRISMA_ENGINE_COMMIT}" ]; then
  echo "The Nix Prisma engine does not match the installed Prisma CLI." >&2
  echo "Expected ${locked_prisma_engine_commit}; got ${STUDYSTARTER_PRISMA_ENGINE_COMMIT}." >&2
  exit 1
fi

test_port="${TEST_POSTGRES_PORT:-54329}"
test_temp_root="${RUNNER_TEMP:-/tmp}"
test_data_dir="$(mktemp -d "${test_temp_root%/}/studystarter-postgres.XXXXXX")"
test_socket_dir="$(mktemp -d /tmp/studystarter-pg-socket.XXXXXX)"
test_log_file="${test_data_dir}/postgres.log"
test_database_url="postgresql://studystarter@localhost:${test_port}/studystarter_test?host=${test_socket_dir}&schema=public"

cleanup() {
  local status=$?
  set +e

  if [ "${status}" -ne 0 ] && [ -f "${test_log_file}" ]; then
    cat "${test_log_file}"
  fi

  if [ -f "${test_data_dir}/postmaster.pid" ]; then
    pg_ctl -D "${test_data_dir}" -m immediate stop >/dev/null 2>&1
  fi

  rm -rf -- "${test_data_dir}"
  rm -rf -- "${test_socket_dir}"
  exit "${status}"
}

trap cleanup EXIT

initdb \
  --pgdata="${test_data_dir}" \
  --username=studystarter \
  --auth=trust \
  --encoding=UTF8 \
  --no-locale

pg_ctl \
  --pgdata="${test_data_dir}" \
  --log="${test_log_file}" \
  --wait \
  start \
  --options="-h '' -p ${test_port} -k ${test_socket_dir}"

createdb \
  --host="${test_socket_dir}" \
  --port="${test_port}" \
  --username=studystarter \
  studystarter_test

pnpm exec prisma generate
DATABASE_URL="${test_database_url}" pnpm exec prisma migrate deploy
DATABASE_URL_TEST="${test_database_url}" TEST_POSTGRES_SOCKET_DIR="${test_socket_dir}" pnpm run test:integration "$@"
