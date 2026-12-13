#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"

# Snapshot file IDs locate the original binaries. Trust only the checked-in SHA-256 sums.
"${run[@]}" --read-only --tmpfs /tmp:rw,nosuid,nodev,size=64m \
  -v "$base/tools:/tools" -w /tmp "$img" bash -euc '
  download() {
    local name=$1 snapshot=$2 pool=$3
    local -a fetch=(curl --fail --silent --show-error --location --proto =https
                    --connect-timeout 10 --max-time 60 --retry 2 --output "$name")
    "${fetch[@]}" "https://snapshot.debian.org/file/$snapshot" ||
      "${fetch[@]}" "https://deb.debian.org/debian/pool/main/$pool/$name"
  }

  download strace_6.1-0.1_amd64.deb 357b16849942bc7585ee0dcdd63d5dba677b7130 s/strace
  download libunwind8_1.6.2-3_amd64.deb ccba062835352335a66dd7436654582467971a5a libu/libunwind
  sha256sum -c /tools/sha256
  for d in *.deb; do dpkg-deb -x "$d" /tmp/unpack; done
  cp -L unpack/usr/lib/x86_64-linux-gnu/*.so.* /tools/
  cp unpack/usr/bin/strace /tools/
  LD_LIBRARY_PATH=/tools /tools/strace -V'
