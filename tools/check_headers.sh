#!/usr/bin/env bash
set -euo pipefail
base=${1%/}
network=${2:-true_hourly}
for f in agent-manifest.json "$network.network.json" links.json agent-mcp.json .well-known/nsdeploy.json .well-known/nsdeploy-agent.json; do
 h=$(curl -qfsS --max-time 15 -I -H 'Origin: https://example.org' "$base/$f" | tr -d '\r');
 grep -qi '^access-control-allow-origin: \*$' <<<"$h"
 grep -qi '^content-type: application/json' <<<"$h"
 printf '%s — JSON with wildcard CORS\n' "$base/$f"
done
bridge=$(curl -qfsSI --max-time 15 "$base/bridge/action-bridge.html")
if grep -qi '^x-frame-options:' <<<"$bridge"; then echo 'Unexpected framing restriction' >&2; exit 1; fi
printf '%s — no X-Frame-Options\n' "$base/bridge/action-bridge.html"
