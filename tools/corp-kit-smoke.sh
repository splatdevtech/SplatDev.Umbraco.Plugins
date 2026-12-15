#!/usr/bin/env bash
# Smoke checks for SplatDev.Umbraco.Themes.Corporate 2.x against a running Umbraco 17 site that
# installed the kit's sample content (SplatDev:Themes:Corporate:SampleContent=true) on a fresh
# database. tools/corp-kit-live.sh fresh starts such a site and runs this.
#
#   tools/corp-kit-smoke.sh <baseUrl>
#
# Prints one PASS/FAIL line per check and exits non-zero if any check failed. Needs bash, curl,
# jq and python3 (to decode HTML entities before matching text).
#
# The sample's es-ES and pt-BR pages are routed through the culture domains the kit assigns to
# the sample root (/es, /pt); en-US, the default language, stays at /. CORP_ES and CORP_PT
# override the prefixes.
#
# Checks:
# - each of the ten page types (home = corpRoot, About, Services, Team, Contact, Privacy = corpPage,
#   Work list, a case study, Insights list, an article) is 200 in en-US, es-ES and pt-BR, and its
#   raw HTML holds that culture's editor text, and the es-ES and pt-BR pages do not hold the
#   en-US text;
# - the Block List sections render on 17: six service cards and four stats on the home page,
#   two stats on About, three members on Team;
# - kitTestimonial nodes are not linked from any page and have no routable URL;
# - GraphQL: caseStudies(culture:"pt-BR") returns 3 items and articles(first:3) returns 3;
# - corporate.js and corporate.css are 200 with JavaScript/CSS types, and the self-hosted
#   .woff2 files they reference are 200 font/woff2;
# - no page references a third-party host in a src or stylesheet href.
# It also lists, as INFO lines, every same-site link on those pages that answers 404.
set -u

BASE="${1:?usage: corp-kit-smoke.sh <baseUrl>}"
BASE="${BASE%/}"
ES="${CORP_ES:-/es}"
PT="${CORP_PT:-/pt}"
FAILS=0
CHECKS=0
TMP="$(mktemp -d "${TMPDIR:-/tmp}/corp-smoke.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

pass() { CHECKS=$((CHECKS + 1)); echo "PASS  $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILS=$((FAILS + 1)); echo "FAIL  $1${2:+ :: $2}"; }

# fetch <path> <file> -> STATUS; the body, entity-decoded, is written to <file>.
fetch() {
  STATUS=$(curl -s -o "$2.raw" -w '%{http_code}' "$BASE$1")
  python3 -c 'import html,sys; sys.stdout.write(html.unescape(open(sys.argv[1],encoding="utf-8",errors="replace").read()))' "$2.raw" > "$2"
}
has() { grep -qF -- "$2" "$1"; }

# Path segments per culture (from Config/sample-content.yml node names).
declare -A SEG=(
  [en.about]=about [en.services]=services [en.team]=team [en.contact]=contact [en.privacy]=privacy [en.work]=work [en.insights]=insights
  [es.about]=nosotros [es.services]=servicios [es.team]=equipo [es.contact]=contacto [es.privacy]=privacidad [es.work]=trabajos [es.insights]=publicaciones
  [pt.about]=sobre [pt.services]=servicos [pt.team]=equipe [pt.contact]=contato [pt.privacy]=privacidade [pt.work]=trabalhos [pt.insights]=publicacoes
)
# One piece of editor text per page and culture, from the same file.
declare -A TXT=(
  [en.home]="We build software that moves your business forward"
  [es.home]="Creamos software que impulsa tu negocio"
  [pt.home]="Criamos software que faz seu negócio avançar"
  [en.about]="About [Company]"            [es.about]="Sobre [Company]"            [pt.about]="Sobre [Company]"   
  [en.services]="Custom software"         [es.services]="Servicios"               [pt.services]="Serviços"
  [en.team]="Our team"                    [es.team]="Nuestro equipo"              [pt.team]="Nossa equipe"
  [en.contact]="Get in touch"             [es.contact]="Contáctanos"              [pt.contact]="Fale conosco"
  [en.privacy]="Privacy policy"           [es.privacy]="Política de privacidad"   [pt.privacy]="Política de privacidade"
  [en.work]="Selected work"               [es.work]="Trabajos destacados"         [pt.work]="Trabalhos selecionados"
  [en.insights]="Latest insights"         [es.insights]="Últimas publicaciones"   [pt.insights]="Últimas publicações"
  [en.case]="[Project title A]"           [es.case]="[Título del proyecto A]"     [pt.case]="[Título do projeto A]"
  [en.article]="Choosing a CMS your editors will actually use"
  [es.article]="Cómo elegir un CMS que tus editores usen de verdad"
  [pt.article]="Como escolher um CMS que seus editores vão usar de verdade"
)

PAGES=()   # every fetched file, for the link and host checks
for c in en es pt; do
  case "$c" in en) P="" ;; es) P="$ES" ;; pt) P="$PT" ;; esac
  declare -A PATHS=([home]="$P/")
  for k in about services team contact privacy work insights; do PATHS[$k]="$P/${SEG[$c.$k]}/"; done

  # Case study and article: the first card the list pages render.
  fetch "${PATHS[work]}" "$TMP/$c.work.list"
  PATHS[case]=$(grep -oE '<a data-case slot="items" href="[^"]+"' "$TMP/$c.work.list" | head -1 | sed -E 's/.*href="([^"]+)"/\1/')
  fetch "${PATHS[insights]}" "$TMP/$c.insights.list"
  # The article whose title is checked is the one dated first in the sample (2026-11-20).
  PATHS[article]=$(grep -oE '<a data-article slot="items" href="[^"]+"' "$TMP/$c.insights.list" | head -1 | sed -E 's/.*href="([^"]+)"/\1/')

  for k in home about services team contact privacy work case insights article; do
    path="${PATHS[$k]}"
    if [ -z "$path" ]; then fail "$c $k: found its URL on the list page"; continue; fi
    f="$TMP/$c.$k"
    fetch "$path" "$f"
    PAGES+=("$f")
    if [ "$STATUS" = 200 ] && has "$f" "${TXT[$c.$k]}"; then
      pass "$c $k $path is 200 with \"${TXT[$c.$k]}\""
    else
      fail "$c $k $path is 200 with \"${TXT[$c.$k]}\"" "HTTP $STATUS"
    fi
    if [ "$c" != en ] && [ "$k" != services ] && has "$f" "${TXT[en.$k]}"; then
      fail "$c $k $path does not show the en-US text" "found \"${TXT[en.$k]}\""
    fi
  done
  unset PATHS
done

# The es-ES home page is Spanish throughout: lang, consent text, a service.
if grep -q '<html lang="es-ES"' "$TMP/es.home" && has "$TMP/es.home" "Usamos cookies para que este sitio funcione" \
   && has "$TMP/es.home" "Software a medida"; then
  pass "es-ES home has lang=es-ES, the Spanish consent text and Spanish services"
else
  fail "es-ES home has lang=es-ES, the Spanish consent text and Spanish services" \
    "$(grep -o '<html[^>]*>' "$TMP/es.home" | head -1)"
fi

# Block List sections (written by Yaml2Schema in the current Umbraco 15+ format) render on Umbraco 17.
count() { grep -oE -- "$2" "$1" | wc -l | tr -d ' '; }
n=$(count "$TMP/en.home" '<corp-card slot="items"'); [ "$n" = 6 ] && pass "home: 6 service cards from the services block list" || fail "home: 6 service cards from the services block list" "got $n"
n=$(count "$TMP/en.home" '<div data-stat>'); [ "$n" = 4 ] && pass "home: 4 stats from the stats block list" || fail "home: 4 stats from the stats block list" "got $n"
n=$(count "$TMP/en.about" '<div data-stat>'); [ "$n" = 2 ] && pass "about: 2 stats from the stats block list" || fail "about: 2 stats from the stats block list" "got $n"
n=$(count "$TMP/en.team" '<corp-card slot="items"'); [ "$n" = 3 ] && pass "team: 3 members from the team block list" || fail "team: 3 members from the team block list" "got $n"
n=$(count "$TMP/es.services" '<corp-card slot="items"'); [ "$n" = 6 ] && pass "es services: 6 cards from the varying block list" || fail "es services: 6 cards" "got $n"
n=$(count "$TMP/en.home" '<corp-quote>'); [ "$n" = 2 ] && pass "home: 2 testimonials as corp-quote" || fail "home: 2 testimonials as corp-quote" "got $n"

# Editor links (URL Picker values) render: the hero's two actions and the call to action.
# Umbraco 17 ignores the pre-v14 config key maxNumberOfItems, so a one-link picker read as
# Value<Link> was null and none of these rendered (fixed in Base 2.1.0 / Corporate 2.0.0).
for c in en es pt; do
  n=$(count "$TMP/$c.home" '<a slot="actions"')
  [ "$n" -ge 4 ] && pass "$c home: hero, work and call-to-action links render ($n)" || fail "$c home: hero, work and call-to-action links render" "got $n <a slot=\"actions\">"
done
grep -q '<a slot="actions" href="/contact/">Start a project</a>' "$TMP/en.home" \
  && pass "en home: hero primary link is the editor's /contact/ 'Start a project'" \
  || fail "en home: hero primary link is the editor's /contact/ 'Start a project'" "$(grep -o '<a slot="actions"[^<]*' "$TMP/en.home" | head -4 | tr '\n' ' ')"

# The sample's buttons are document links, so each language's button opens that language's page.
for pair in es:/es/contacto/ es:/es/trabajos/ pt:/pt/contato/ pt:/pt/trabalhos/; do
  c=${pair%%:*}; l=${pair#*:}
  if grep -q "<a slot=\"actions\" href=\"$l\"" "$TMP/$c.home"; then
    s=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$l")
    [ "$s" = 200 ] && pass "$c home links to $l, which answers 200" || fail "$c home links to $l, which answers 200" "HTTP $s"
  else
    fail "$c home links to $l" "$(grep -o '<a slot="actions"[^<]*' "$TMP/$c.home" | head -4 | tr '\n' ' ')"
  fi
done

# Testimonials are data: never linked, never routable.
if cat "${PAGES[@]}" | grep -qiE 'href="[^"]*(testimonial|testimonio|depoimento)'; then
  fail "no page links to a kitTestimonial" "$(cat "${PAGES[@]}" | grep -oiE 'href="[^"]*(testimonial|testimonio|depoimento)[^"]*"' | sort -u | head -3)"
else
  pass "no page links to a kitTestimonial"
fi
for p in /testimonial-client-a/ "$ES/testimonio-client-a/" "$PT/depoimento-client-a/"; do
  s=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$p")
  [ "$s" = 404 ] && pass "kitTestimonial $p has no page (404)" || fail "kitTestimonial $p has no page (404)" "HTTP $s"
done

# GraphQL sample data.
gql() { curl -s -X POST -H 'Content-Type: application/json' --data "$1" "$BASE/graphql"; }
out=$(gql '{"query":"{ caseStudies(culture: \"pt-BR\") { name industry url } }"}')
n=$(printf '%s' "$out" | jq '.data.caseStudies | length' 2>/dev/null)
[ "$n" = 3 ] && pass "GraphQL caseStudies(culture:\"pt-BR\") returns 3" || fail "GraphQL caseStudies(culture:\"pt-BR\") returns 3" "$(printf '%s' "$out" | head -c 300)"
printf '%s' "$out" | jq -e '[.data.caseStudies[].name] | index("[Título do projeto A]")' >/dev/null 2>&1 \
  && pass "pt-BR case studies carry their pt-BR names" || fail "pt-BR case studies carry their pt-BR names" "$(printf '%s' "$out" | head -c 300)"
out=$(gql '{"query":"{ articles(first: 3) { name publishDate } }"}')
n=$(printf '%s' "$out" | jq '.data.articles | length' 2>/dev/null)
[ "$n" = 3 ] && pass "GraphQL articles(first:3) returns 3" || fail "GraphQL articles(first:3) returns 3" "$(printf '%s' "$out" | head -c 300)"

# Bundles and fonts.
head_of() { curl -s -D - -o "$TMP/asset" "$BASE$1" | tr -d '\r'; }
for a in js css; do
  h=$(head_of "/App_Plugins/ThemesCorporate/dist/corporate.$a")
  s=$(printf '%s' "$h" | head -1 | awk '{print $2}'); t=$(printf '%s' "$h" | grep -i '^content-type:' | head -1 | cut -d' ' -f2-)
  want=$([ "$a" = js ] && echo javascript || echo css)
  if [ "$s" = 200 ] && printf '%s' "$t" | grep -qi "$want"; then pass "corporate.$a is 200 $t"; else fail "corporate.$a is 200 $want" "HTTP $s '$t'"; fi
  if [ "$a" = css ]; then cp "$TMP/asset" "$TMP/corporate.css"; fi
done
FONTS=$(grep -oE 'url\(["'"'"']?[^)"'"'"']+\.woff2' "$TMP/corporate.css" | sed -E 's/url\(["'"'"']?//' | sort -u)
[ -n "$FONTS" ] && pass "corporate.css declares $(echo "$FONTS" | wc -l | tr -d ' ') .woff2 source(s)" || fail "corporate.css declares .woff2 sources"
for u in $FONTS; do
  case "$u" in
    http*://*) fail "font $u is self-hosted" "absolute URL"; continue ;;
    /*) p="$u" ;;
    *) p="/App_Plugins/ThemesCorporate/dist/${u#./}" ;;
  esac
  h=$(head_of "$p"); s=$(printf '%s' "$h" | head -1 | awk '{print $2}'); t=$(printf '%s' "$h" | grep -i '^content-type:' | head -1 | cut -d' ' -f2-)
  [ "$s" = 200 ] && [ "$t" = font/woff2 ] && pass "$p is 200 font/woff2" || fail "$p is 200 font/woff2" "HTTP $s '$t'"
done
if grep -qE 'https?://' "$TMP/corporate.css"; then
  fail "corporate.css references no absolute URL" "$(grep -oE 'https?://[^)"'"'"' ]+' "$TMP/corporate.css" | sort -u | head -3)"
else
  pass "corporate.css references no absolute URL"
fi

# No page loads anything from another host (scripts, styles, images, fonts).
ext=$(cat "${PAGES[@]}" | grep -oE '<(script|img|link|source|iframe)[^>]+(src|href)="(https?:)?//[^"]+"' | sort -u)
[ -z "$ext" ] && pass "no page loads a resource from another host" || fail "no page loads a resource from another host" "$(echo "$ext" | head -3)"

# Same-site links that do not answer 200 (reported, not failed).
LINKS=$(cat "${PAGES[@]}" | grep -oE 'href="/[^"/][^"]*"' | sed -E 's/href="([^"]*)"/\1/' | grep -v '^/App_Plugins/' | sort -u)
broken=0
for l in $LINKS; do
  s=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$l")
  if [ "$s" != 200 ]; then broken=$((broken + 1)); echo "INFO  link $l answers $s"; fi
done
echo "INFO  $broken of $(echo "$LINKS" | wc -l | tr -d ' ') same-site links on the checked pages do not answer 200"

echo "$((CHECKS - FAILS))/$CHECKS checks passed"
[ "$FAILS" -eq 0 ]
