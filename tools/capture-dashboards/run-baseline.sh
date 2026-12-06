#!/usr/bin/env bash
# Starts an already-built baseline site, runs one of this folder's scripts against it, and
# stops the site again - all in one process, because a server started by one shell is not
# reachable from the next in some sandboxes.
#
#   tools/capture-dashboards/run-baseline.sh 17 audit.mjs PdfCurator
#   tools/capture-dashboards/run-baseline.sh 13 audit13.mjs
#
# Build the baseline first (dotnet build test-environments/Umbraco1x.Baseline); this runs
# it with --no-build. Umbraco 13 only discovers plugins through physical
# App_Plugins/<Name>/package.manifest folders, which a NuGet install creates and a project
# reference does not, so for 13 they are copied in for the run and removed afterwards.
set -u
V="${1:?usage: run-baseline.sh 13|17 <script.mjs> [args...]}"; shift
SCRIPT="${1:?script}"; shift
HERE="$(cd "$(dirname "$0")" && pwd)"
R="$(cd "$HERE/../.." && pwd)"
B="$R/test-environments/Umbraco$V.Baseline"
PORT=$([ "$V" = 13 ] && echo 5001 || echo 5000)
LOG="${TMPDIR:-/tmp}/baseline$V.site.log"
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy NO_PROXY no_proxy

if [ "$V" = 13 ]; then
  # Smidge caches the composite JS bundle; a stale one serves the previous run's dashboards.
  find "$B" -maxdepth 5 -type d -iname smidge -not -path "*/bin/*" -not -path "*/obj/*" -exec rm -rf {} + 2>/dev/null
  mkdir -p "$B/App_Plugins"
  for m in "$R"/SplatDev.Umbraco.Plugins.*/App_Plugins/*/package.manifest \
           "$R"/SplatDev.Umbraco.Plugins.*/SplatDev.Umbraco.Plugins.*/App_Plugins/*/package.manifest; do
    [ -f "$m" ] && cp -r "$(dirname "$m")" "$B/App_Plugins/"
  done
fi

cd "$B"
export Umbraco__CMS__Unattended__UpgradeUnattended=true
dotnet run --no-build --no-launch-profile > "$LOG" 2>&1 &
SITE=$!
cleanup() {
  kill "$SITE" 2>/dev/null; sleep 2
  [ "$V" = 13 ] && rm -rf "$B/App_Plugins"
  return 0
}
trap cleanup EXIT

for i in $(seq 1 150); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/umbraco" || true)
  { [ "$code" = 200 ] || [ "$code" = 302 ]; } && break
  kill -0 "$SITE" 2>/dev/null || { echo "site exited"; tail -30 "$LOG"; exit 1; }
  sleep 2
done
echo "Umbraco $V up on :$PORT after $((i*2))s"

export UMB_PASS="$(python3 -c "import json;print(json.load(open('$B/appsettings.json',encoding='utf-8-sig'))['Umbraco']['CMS']['Unattended']['UnattendedUserPassword'])")"
export BASE_URL="http://127.0.0.1:$PORT" UMB_USER="${UMB_USER:-admin@splatdev.com}"
cd "$HERE" && node "$SCRIPT" "$@"
