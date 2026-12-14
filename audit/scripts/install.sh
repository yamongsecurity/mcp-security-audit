#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
status=0
pids=()

wait_for_installs() {
  for job in "${pids[@]}"; do
    wait "$job" || status=1
  done
  pids=()
}

for id in "$@"; do
  "${run[@]}" -v "$base/installs/$id:/pkg" -w /pkg "$img" bash -ec '
    npm ci --ignore-scripts --no-fund --no-audit
    npm ls --all --json > tree.json || true
    if [[ "$1" == github ]]; then
      modules=node_modules/@modelcontextprotocol/server-github/node_modules
      mkdir -p "$modules"
      mkdir "$modules/zod-to-json-schema"
      cp /scripts/github-schema.cjs "$modules/zod-to-json-schema/index.js"
    fi
  ' bash "$id" > "artifacts/$id-install.log" 2>&1 &
  pids+=("$!")
  if (( ${#pids[@]} == 4 )); then wait_for_installs; fi
done
wait_for_installs
if (( status != 0 )); then echo "Check the npm logs in $base/artifacts" >&2; fi
exit "$status"
