#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
# Only the tool download step needs the image's apt user and root. No project code runs here.
docker run --rm --cap-drop NET_RAW --security-opt no-new-privileges \
  -v "$base/tools:/tools" -w /tmp "$img" bash -ec '
  apt-get update -qq
  apt-get download strace=6.1-0.1 libunwind8=1.6.2-3
  sha256sum -c /tools/sha256
  for d in *.deb; do dpkg-deb -x "$d" /tmp/unpack; done
  cp -L unpack/usr/lib/x86_64-linux-gnu/*.so.* /tools/
  cp unpack/usr/bin/strace /tools/
  LD_LIBRARY_PATH=/tools /tools/strace -V'
