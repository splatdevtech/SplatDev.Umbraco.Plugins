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
# Checks: the raw HTML carries every slotted probe string; core.js and lit.js are served as
# JavaScript; the import map is present; the brand <style> carries --sd-color-primary; and
# data-sd-culture is the page's culture on both variants.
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
  if printf '%s' "$EN_HTML" | grep -qF -- "$s"; then pass "html has '$s'"; else fail "html has '$s'"; fi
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

# The module the layout loads, with its ?v=, and the import map's lit entry.
CORE_SRC=$(printf '%s' "$EN_HTML" | grep -oE '<script type="module" src="[^"]*core\.js[^"]*"' | head -1 | sed -E 's/.*src="([^"]*)"/\1/')
MAP=$(printf '%s' "$EN_HTML" | tr '\n' ' ' | grep -oE '<script type="importmap">[^<]*</script>' | head -1 \
  | sed -E 's#<script type="importmap">(.*)</script>#\1#')
if [ -n "$MAP" ] && printf '%s' "$MAP" | jq -e '.imports.lit | type == "string"' >/dev/null 2>&1; then
  pass "import map present with a lit entry"
else
  fail "import map present with a lit entry" "${MAP:-<none>}"
fi
LIT_SRC=$(printf '%s' "$MAP" | jq -r '.imports.lit // empty' 2>/dev/null)

for pair in "core.js|${CORE_SRC:-/App_Plugins/ThemesBase/dist/core.js}" "lit.js|${LIT_SRC:-/App_Plugins/ThemesBase/dist/lit.js}"; do
  name="${pair%%|*}"; path="${pair#*|}"
  fetch "$path"
  if [ "$STATUS" = 200 ] && printf '%s' "$CTYPE" | grep -qiE 'javascript'; then
    pass "$name ($path) is 200 $CTYPE"
  else
    fail "$name ($path) is 200 JavaScript" "HTTP $STATUS '$CTYPE'"
  fi
done
# And the bare paths the brief names, without ?v=.
for path in /App_Plugins/ThemesBase/dist/core.js /App_Plugins/ThemesBase/dist/lit.js; do
  fetch "$path"
  if [ "$STATUS" = 200 ] && printf '%s' "$CTYPE" | grep -qiE 'javascript'; then
    pass "$path is 200 $CTYPE"
  else
    fail "$path is 200 JavaScript" "HTTP $STATUS '$CTYPE'"
  fi
done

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
