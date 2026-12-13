#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
for flag in off on; do
 bash scripts/batch.sh "$flag" open plain context7 sentry supabase firecrawl remote sdk-http sdk-sse client-http client-sse github slack stripe notion
 bash scripts/batch.sh "$flag" open upper context7 sentry supabase firecrawl
 bash scripts/batch.sh "$flag" open docs remote sdk-http client-http
 bash scripts/case.sh remote "$flag" open docsdefault
 bash scripts/batch.sh "$flag" closed plain sentry github slack remote stripe
 bash scripts/case.sh remote "$flag" closed docs
 bash scripts/case.sh remote "$flag" closed docsdefault
 bash scripts/batch.sh "$flag" fixture plain sdk-http sdk-sse client-http client-sse remote
 bash scripts/case.sh github "$flag" fixture nodefetch
done
bash scripts/case.sh remote off open native
bash scripts/case.sh remote off open docsproxy
bash scripts/batch.sh off open diag sentry supabase context7 firecrawl github slack remote
