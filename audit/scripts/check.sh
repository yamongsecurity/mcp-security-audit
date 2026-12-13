#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
mkdir -p derived
"${run[@]}" --network none --read-only \
  -v "$base/runs:/data/runs:ro" -v "$base/installs:/data/installs:ro" \
  -v "$base/registry:/data/registry:ro" -v "$base/derived:/data/derived" \
  -w /data "$img" node /scripts/check.mjs "$@"
