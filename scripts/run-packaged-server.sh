#!/usr/bin/env bash
set -eu

package_dir=$1
node_bin=$2
runtime_dir=$(mktemp -d "${TMPDIR:-/tmp}/study-next.XXXXXXXX")
child_pid=

# Called by the EXIT trap.
# shellcheck disable=SC2329
cleanup() {
  find "$runtime_dir" -type d -exec chmod u+w {} + 2>/dev/null || true
  rm -rf -- "$runtime_dir"
}

# Called by the TERM and INT traps.
# shellcheck disable=SC2329
stop_child() {
  if [ -n "$child_pid" ]; then
    kill -TERM "$child_pid" 2>/dev/null || true
    wait "$child_pid" 2>/dev/null || true
  fi
  exit 143
}

trap cleanup EXIT
trap stop_child TERM INT

# Directories must be writable; immutable package files can remain symlinks.
cp -rs "$package_dir/share/study/." "$runtime_dir/"
# Nix store directories are read-only; make only the new directories writable.
find "$runtime_dir" -type d -exec chmod u+w {} +

# Cache entries must never be links back into the read-only package.
rm -rf -- "$runtime_dir/.next/cache"
mkdir -p "$runtime_dir/.next/cache"
if [ -d "$package_dir/share/study/.next/server/route-cache" ]; then
  rm -rf -- "$runtime_dir/.next/server/route-cache"
  cp -rL --no-preserve=mode "$package_dir/share/study/.next/server/route-cache" \
    "$runtime_dir/.next/server/route-cache"
fi

# Node resolves a symlinked entry point to its store location. Copy this small
# file so Next uses the writable runtime tree as its application directory.
rm "$runtime_dir/server.js"
cp "$package_dir/share/study/server.js" "$runtime_dir/server.js"

"$node_bin" "$runtime_dir/server.js" &
child_pid=$!
set +e
wait "$child_pid"
status=$?
set -e
exit "$status"
