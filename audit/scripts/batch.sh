#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
flag=$1; net=$2; variant=$3; shift 3
printf '%s\n' "$@" | xargs -P 4 -I CASE bash scripts/case.sh CASE "$flag" "$net" "$variant"
