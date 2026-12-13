#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
case "${1:-}" in
  --live|--fixture) ;;
  *) echo "Use --fixture (12 local cases) or --live (77 cases including public services). Both download tools and packages." >&2; exit 2 ;;
esac
dest=$(mktemp -d /tmp/mcp-replay.XXXXXXXX)
echo "Replay location $dest"
mkdir -p "$dest"/{artifacts,runs,tools,installs}
cp -R scripts registry "$dest/"
cp tools/sha256 "$dest/tools/"
for d in installs/*; do
  mkdir -p "$dest/$d"
  cp "$d"/package{,-lock}.json "$dest/$d/"
done
cd "$dest"
bash scripts/get-tools.sh
if [[ "$1" == --fixture ]]; then
  bash scripts/install.sh github remote sdk client
  for flag in off on; do
    bash scripts/batch.sh "$flag" fixture plain sdk-http sdk-sse client-http client-sse remote
    bash scripts/case.sh github "$flag" fixture nodefetch
  done
  bash scripts/check.sh --fixture
else
  bash scripts/install.sh github slack stripe notion context7 sentry supabase firecrawl remote sdk client
  bash scripts/matrix.sh
  bash scripts/check.sh
fi
