#!/usr/bin/env bash
# Smoke checks for the SplatDev.Umbraco.Themes.Base kit core against a running Umbraco 17 site.
#
#   tools/sd-core-smoke.sh <baseUrl>
#
# Prints one PASS/FAIL line per check and exits non-zero if any check failed. Needs bash, curl
# and jq only.
#
# It asserts the page seeded by the Umbraco 17 baseline's
# test-environments/Umbraco17.Baseline/Fixtures/SdCoreFixtureComposer.cs (run the site with
# SD_CORE_FIXTURE=1 GRAPHQL_SMOKE_FIXTURE=1): a kit page on /Views/SdKit/_SdLayout.cshtml at
# /sd-core-probe/ (en-US) and /sd-core-probe-pt/ (pt-BR), brandPrimary #8056D1.
#
# Checks: the raw HTML carries every slotted probe string as element text (>text<, so an
# attribute such as id="probe-marquee" cannot satisfy it); the layout loads core.js from its one
# unversioned URL and writes no import map (an inline one is blocked by nonce-based CSPs); core.js
# and lit.js are served as JavaScript with Cache-Control: no-cache; the brand <style> carries
# --sd-color-primary; and data-sd-culture is the page's culture on both variants.
#
# The browser half (elements defined, consent, reduced motion, gql, fallback) is
# tools/capture-dashboards/sd-core-check.mjs.
set -u

BASE="${1:?usage: sd-core-smoke.sh <baseUrl>}"
BASE="${BASE%/}"
EN_PATH="${SD_CORE_EN_PATH:-/sd-core-probe/}"
PT_PATH="${SD_CORE_PT_PATH:-/sd-core-probe-pt/}"
BRAND="${SD_CORE_BRAND:-#8056D1}"
FAILS=0
CHECKS=0

pass() { CHECKS=$((CHECKS + 1)); echo "PASS  $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILS=$((FAILS + 1)); echo "FAIL  $1${2:+ :: $2}"; }

# fetch <path> -> sets STATUS, CTYPE and BODY
fetch() {
  local out
  out=$(curl -s -w '\n%{http_code}\n%{content_type}' "$BASE$1")
  CTYPE="${out##*$'\n'}"; out="${out%$'\n'*}"
  STATUS="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
}

fetch "$EN_PATH"
EN_STATUS="$STATUS"; EN_HTML="$BODY"
[ "$EN_STATUS" = 200 ] && pass "en-US page $EN_PATH is 200" || fail "en-US page $EN_PATH is 200" "HTTP $EN_STATUS"

for s in probe-eyebrow probe-title probe-lead probe-body probe-button probe-marquee \
         probe-before probe-after probe-faq-q1 probe-faq-a1 probe-faq-q2 probe-faq-a2 \
         probe-courses-title probe-course-server; do
  # Match element content (>text<), never an attribute: id="probe-marquee" and
  # id="probe-before-after" would otherwise satisfy probe-marquee/probe-before/probe-after.
  if printf '%s' "$EN_HTML" | grep -qF -- ">$s<"; then pass "html has text >$s<"; else fail "html has text >$s<"; fi
done

for tag in sd-nav sd-footer sd-consent-banner sd-section sd-button sd-marquee sd-before-after \
           sd-faq sd-faq-item sd-store-badges; do
  if printf '%s' "$EN_HTML" | grep -qF -- "<$tag"; then pass "html has <$tag>"; else fail "html has <$tag>"; fi
done

if printf '%s' "$EN_HTML" | grep -qF 'ios-href="https://apps.apple.com/'; then
  pass "sd-store-badges carries ios-href"
else
  fail "sd-store-badges carries ios-href"
fi

# The layout loads core.js from exactly SdPage.CoreModuleUrl (no query string) and has no import map.
CORE_URL=/App_Plugins/ThemesBase/dist/core.js
LIT_URL=/App_Plugins/ThemesBase/dist/lit.js
CORE_SRCS=$(printf '%s' "$EN_HTML" | grep -oE '<script type="module" src="[^"]*"' | sed -E 's/.*src="([^"]*)"/\1/' | sort -u)
if [ "$CORE_SRCS" = "$CORE_URL" ]; then
  pass "layout loads core.js as $CORE_URL, unversioned"
else
  fail "layout loads core.js as $CORE_URL, unversioned" "module srcs: ${CORE_SRCS:-<none>}"
fi
if printf '%s' "$EN_HTML" | grep -qF 'type="importmap"'; then
  fail "no import map in the page"
else
  pass "no import map in the page"
fi

for path in "$CORE_URL" "$LIT_URL"; do
  out=$(curl -s -D - -o /dev/null "$BASE$path")
  status=$(printf '%s' "$out" | head -1 | awk '{print $2}')
  ctype=$(printf '%s' "$out" | grep -i '^content-type:' | head -1 | cut -d' ' -f2- | tr -d '\r')
  cc=$(printf '%s' "$out" | grep -i '^cache-control:' | head -1 | cut -d' ' -f2- | tr -d '\r')
  if [ "$status" = 200 ] && printf '%s' "$ctype" | grep -qi javascript; then
    pass "$path is 200 $ctype"
  else
    fail "$path is 200 JavaScript" "HTTP $status '$ctype'"
  fi
  if printf '%s' "$cc" | grep -qi 'no-cache'; then
    pass "$path has Cache-Control: $cc"
  else
    fail "$path has Cache-Control containing no-cache" "got '${cc}'"
  fi
done

# The hashed chunks core.js imports keep the default caching (their names change per build).
CHUNK=$(curl -s "$BASE$CORE_URL" | grep -oE 'chunks/[A-Za-z0-9_.-]+\.js' | head -1)
if [ -n "$CHUNK" ]; then
  cc=$(curl -s -D - -o /dev/null "$BASE/App_Plugins/ThemesBase/dist/$CHUNK" | grep -i '^cache-control:' | head -1 | tr -d '\r')
  if printf '%s' "$cc" | grep -qi 'no-cache'; then
    fail "hashed $CHUNK keeps default caching" "got '$cc'"
  else
    pass "hashed $CHUNK keeps default caching (${cc:-no Cache-Control})"
  fi
else
  fail "core.js imports a hashed chunk"
fi

STYLE=$(printf '%s' "$EN_HTML" | tr '\n' ' ' | grep -oE '<style>[^<]*</style>' | head -1)
if printf '%s' "$STYLE" | grep -qF -- "--sd-color-primary:$BRAND"; then
  pass "brand <style> has --sd-color-primary:$BRAND"
else
  fail "brand <style> has --sd-color-primary:$BRAND" "${STYLE:-<no style block>}"
fi

culture_of() { printf '%s' "$1" | grep -oE '<html[^>]*data-sd-culture="[^"]*"' | head -1 | sed -E 's/.*data-sd-culture="([^"]*)"/\1/'; }

c=$(culture_of "$EN_HTML")
[ "$c" = en-US ] && pass "data-sd-culture is en-US on $EN_PATH" || fail "data-sd-culture is en-US on $EN_PATH" "got '${c}'"

fetch "$PT_PATH"
c=$(culture_of "$BODY")
if [ "$STATUS" = 200 ] && [ "$c" = pt-BR ]; then
  pass "data-sd-culture is pt-BR on $PT_PATH"
else
  fail "data-sd-culture is pt-BR on $PT_PATH" "HTTP $STATUS, got '${c}'"
fi

echo "$((CHECKS - FAILS))/$CHECKS checks passed"
[ "$FAILS" -eq 0 ]
