#!/usr/bin/env bash
# Live check of SplatDev.Umbraco.Themes.Corporate 2.x on the Umbraco 17 baseline, without
# touching the baseline's own database, config/themes or Views.
#
#   tools/corp-kit-live.sh fresh     # new SQLite site, sample content on, then a restart
#   tools/corp-kit-live.sh upgrade   # a COPY of the baseline's existing database and theme guards
#
# Build the baseline first, in Release:
#   dotnet build test-environments/Umbraco17.Baseline/Umbraco17.Baseline.csproj -c Release
#
# Each mode builds a scratch content root under $TMPDIR (CORP_KIT_ROOT overrides it), runs the
# built Umbraco17.Baseline.dll from there, and starts, checks and stops the site inside this one
# process: a server started by one sandboxed shell is not reachable from the next.
#
# fresh:   ConnectionStrings__umbracoDbDSN points at a new SQLite file in the scratch root and the
#          appsettings' unattended install creates the site; SD_CORE_FIXTURE and
#          GRAPHQL_SMOKE_FIXTURE are unset. Two boots on that database:
#            1. kit: SplatDev:Themes:Corporate:SampleContent is true, on the same boot as Umbraco's
#               install, the baseline's ~60 plugin migrations and the 1.x themes' schema installs.
#               The kit must log Installed and assign the culture domains. tools/corp-kit-smoke.sh
#               and capture-dashboards/corp-kit-check.mjs run against it.
#            2. restart: the kit must log AlreadyInstalled and the home page still answer 200.
#          CORP_KIT_SETTLE=1 adds a boot 0 first ("settle"): config/themes/kit.lock holds a
#          placeholder owner, so Corporate is refused and writes nothing while the rest of the
#          baseline installs. It is off by default because a real site installs in one boot: the
#          sample used to be left half-built by "SQLite Error 5: database is locked" there, which
#          the installer now survives (one scope, retried), and the default run proves it.
# upgrade: copies the baseline's umbraco/Data/Umbraco.sqlite.db (and its -wal/-shm), config/themes
#          and Views (a site with the 1.x themes installed), starts it, and reports whether the Corporate
#          kit was RefusedOtherKit or Installed. Either way the site must start and /umbraco
#          must answer 200.
#
# Exits non-zero if any check failed.
set -u
MODE="${1:?usage: corp-kit-live.sh fresh|upgrade}"
R="$(cd "$(dirname "$0")/.." && pwd)"
B="$R/test-environments/Umbraco17.Baseline"
DLL="$B/bin/Release/net10.0/Umbraco17.Baseline.dll"
PORT="${CORP_KIT_PORT:-5000}"
BASE_URL="http://127.0.0.1:$PORT"
S="${CORP_KIT_ROOT:-${TMPDIR:-/tmp}/corp-kit-$MODE}"
# The scratch root is deleted below: refuse anything that is not plainly a scratch folder.
# Compared after realpath -m, so "/tmp/..", "$HOME/." or a trailing slash cannot slip past.
SN=""
[ -n "$S" ] && SN="$(realpath -m -- "$S")"
case "$SN" in
  ""|"/"|"$(realpath -m -- "$HOME")"|"$(realpath -m -- "$R")"|"$(realpath -m -- "$B")")
    echo "refusing CORP_KIT_ROOT='$S'${SN:+ (resolves to $SN)}"; exit 2 ;;
esac
S="$SN"
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy NO_PROXY no_proxy
unset SD_CORE_FIXTURE GRAPHQL_SMOKE_FIXTURE

[ -f "$DLL" ] || { echo "missing $DLL - build the baseline in Release first"; exit 2; }
FAILS=0
pass() { echo "PASS  $1"; }
fail() { FAILS=$((FAILS + 1)); echo "FAIL  $1${2:+ :: $2}"; }

rm -rf "$S"
mkdir -p "$S/wwwroot" "$S/umbraco/Data"
cp "$B/appsettings.json" "$S/"
export ASPNETCORE_URLS="$BASE_URL"
export Kestrel__Endpoints__Http__Url="$BASE_URL"
export Umbraco__CMS__Unattended__UpgradeUnattended=true
export ConnectionStrings__umbracoDbDSN_ProviderName=Microsoft.Data.Sqlite

if [ "$MODE" = fresh ]; then
  export ConnectionStrings__umbracoDbDSN="Data Source=$S/umbraco/Data/corp-fresh.sqlite.db"
elif [ "$MODE" = upgrade ]; then
  for f in Umbraco.sqlite.db Umbraco.sqlite.db-wal Umbraco.sqlite.db-shm; do
    [ -f "$B/umbraco/Data/$f" ] && cp "$B/umbraco/Data/$f" "$S/umbraco/Data/$f"
  done
  [ -d "$B/config" ] && cp -r "$B/config" "$S/"
  [ -d "$B/Views" ] && cp -r "$B/Views" "$S/"
  export ConnectionStrings__umbracoDbDSN="Data Source=$S/umbraco/Data/Umbraco.sqlite.db"
  unset SplatDev__Themes__Corporate__SampleContent
else
  echo "unknown mode '$MODE'"; exit 2
fi

SITE=""
LOG=""
# The JSON trace log keeps the message template and the value apart:
#   "@mt":"Corporate kit: install result {Result}.","Result":"Installed"
kit_results() {
  cat "$S"/umbraco/Logs/*.json 2>/dev/null \
    | grep -o '"Corporate kit: install result {Result}\.","Result":"[A-Za-z]*"' | sed -E 's/.*"Result":"([A-Za-z]*)"/\1/'
}
kit_lines() { cat "$S"/umbraco/Logs/*.json 2>/dev/null | grep -c '"@mt":"Corporate kit: ' || true; }
start_site() {
  LOG="$S/site-$1.log"
  local before i
  before=$(kit_lines)
  (cd "$S" && exec dotnet "$DLL") > "$LOG" 2>&1 &
  SITE=$!
  # No HTTP request until the kit has logged: Corporate's handler runs from
  # UmbracoApplicationStartedNotification, after the other startup handlers.
  for i in $(seq 1 600); do
    [ "$(kit_lines)" -gt "$before" ] && break
    kill -0 "$SITE" 2>/dev/null || { echo "site exited"; tail -40 "$LOG"; return 1; }
    sleep 2
  done
  sleep 3
  RESULT=$(kit_results | tail -1)
  echo "boot '$1': kit logged after $((i * 2))s, result ${RESULT:-<none>}"
}
stop_site() {
  [ -n "$SITE" ] && kill "$SITE" 2>/dev/null
  local i
  for i in $(seq 1 30); do kill -0 "$SITE" 2>/dev/null || break; sleep 1; done
  kill -9 "$SITE" 2>/dev/null
  SITE=""
}
trap stop_site EXIT

if [ "$MODE" = fresh ]; then
  if [ "${CORP_KIT_SETTLE:-0}" = 1 ]; then
    mkdir -p "$S/config/themes"
    printf 'harness-hold' > "$S/config/themes/kit.lock"
    unset SplatDev__Themes__Corporate__SampleContent
    start_site settle || exit 1
    [ "$RESULT" = RefusedOtherKit ] && pass "settle boot: Corporate held back (RefusedOtherKit)" \
      || fail "settle boot: Corporate held back (RefusedOtherKit)" "result ${RESULT:-none}"
    sleep 20
    stop_site
    rm -f "$S/config/themes/kit.lock"
    [ -d "$S/config/themes/corporate" ] && fail "settle boot wrote nothing for Corporate" "config/themes/corporate exists"
  fi

  export SplatDev__Themes__Corporate__SampleContent=true
  start_site kit || exit 1
  [ "$RESULT" = Installed ] && pass "KitInstaller result Installed" || fail "KitInstaller result Installed" "result ${RESULT:-none}"
  if cat "$S"/umbraco/Logs/*.json | grep -q 'assigned sample culture domains {Domains}'; then
    pass "sample culture domains assigned: $(cat "$S"/umbraco/Logs/*.json | grep -o '"Domains":"[^"]*"' | tail -1)"
  else
    fail "sample culture domains assigned"
  fi
  [ -f "$S/config/themes/corporate/content.attempted" ] && pass "sample marked attempted (content.attempted)" \
    || fail "sample marked attempted (content.attempted)"
  [ -f "$S/config/themes/corporate/domains.done" ] && pass "domains recorded (domains.done)" \
    || fail "domains recorded (domains.done)"
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/umbraco")
  [ "$code" = 200 ] && pass "/umbraco is 200" || fail "/umbraco is 200" "HTTP $code"
  "$R/tools/corp-kit-smoke.sh" "$BASE_URL" || FAILS=$((FAILS + 1))
  (cd "$R/tools/capture-dashboards" && BASE_URL="$BASE_URL" node corp-kit-check.mjs) || FAILS=$((FAILS + 1))
  stop_site

  start_site restart || exit 1
  [ "$RESULT" = AlreadyInstalled ] && pass "a restart logs AlreadyInstalled" || fail "a restart logs AlreadyInstalled" "result ${RESULT:-none}"
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/")
  [ "$code" = 200 ] && pass "home is 200 after the restart" || fail "home is 200 after the restart" "HTTP $code"
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/es/")
  [ "$code" = 200 ] && pass "es-ES home is 200 after the restart" || fail "es-ES home is 200 after the restart" "HTTP $code"
else
  start_site upgrade || exit 1
  echo "upgrade: Corporate kit result ${RESULT:-<none>}"
  case "$RESULT" in
    RefusedOtherKit|Installed) pass "upgrade: Corporate kit ended in $RESULT" ;;
    *) fail "upgrade: Corporate kit ended in RefusedOtherKit or Installed" "result ${RESULT:-none}" ;;
  esac
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/umbraco")
  [ "$code" = 200 ] && pass "upgrade: /umbraco is 200" || fail "upgrade: /umbraco is 200" "HTTP $code"
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/")
  echo "upgrade: / answers $code"
fi

echo "logs: $S"
[ "$FAILS" -eq 0 ] && echo "corp-kit-live $MODE: all checks passed" || echo "corp-kit-live $MODE: $FAILS failure(s)"
[ "$FAILS" -eq 0 ]
