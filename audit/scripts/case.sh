#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"

id=$1
flag=$2
net=$3
variant=${4:-plain}
pkg=${id%%-*}
dest="$base/runs/$id-$flag-$net-$variant"
mkdir "$dest"

opts=()
if [[ "$id" == *-* ]]; then
  cp scripts/sdk.mjs "$dest/sdk.mjs"
  opts+=(-v "$dest/sdk.mjs:/sdk.mjs:ro" -v "$base/installs/$pkg/node_modules:/node_modules:ro")
fi
if [[ "$net" == fixture ]]; then
  opts+=(--network none --add-host fixture.test:127.0.0.2)
fi

# The client has loopback only. A second container handles CONNECT over a Unix socket.
if [[ "$net" == closed ]]; then
  mkdir "$dest/link"
  host=$(cat "$base/runs/$id-off-open-plain/host.txt")
  if [[ "$variant" == docs* ]]; then host=docs.mcp.cloudflare.com; fi
  ip=$("${run[@]}" "$img" node -e '
    require("node:dns").lookup(process.argv[1], {family:4}, (e,ip) => {
      if (e) throw e
      console.log(ip)
    })' "$host")
  echo "$ip $host" > "$dest/hosts.txt"
  gateway=$("${run[@]}" -d -v "$dest/link:/link" --read-only --tmpfs /tmp \
    "$img" node /scripts/proxy.mjs gateway)
  cleanup() {
    docker logs "$gateway" > "$dest/gateway.log" 2>&1 || true
    docker stop -t 1 "$gateway" >/dev/null
  }
  trap cleanup EXIT
  for i in {1..80}; do
    if [[ -S "$dest/link/gateway.sock" ]]; then break; fi
    sleep 0.1
  done
  [[ -S "$dest/link/gateway.sock" ]] || { echo "Proxy was not ready" >&2; exit 1; }
  opts+=(--network none --add-host "$host:$ip" -v "$dest/link:/link:ro")
fi

"${run[@]}" --read-only --tmpfs /tmp:rw,nosuid,nodev,size=128m \
  -v "$base/tools:/tools:ro" -v "$base/installs/$pkg:/pkg:ro" \
  -v "$base/registry/index.json:/index.json:ro" -v "$dest:/out" "${opts[@]}" \
  "$img" node /scripts/probe.mjs "$id" "$flag" "$net" "$variant" | tee "$dest/summary.log"
sed -n 's/^  "host": "\([^"]*\)",/\1/p' "$dest/runtime.json" > "$dest/host.txt"
