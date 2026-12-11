#!/usr/bin/env bash
# Smoke checks for SplatDev.Umbraco.Headless.GraphQL against a running site.
#
#   tools/graphql-smoke.sh <baseUrl> [apiKey]
#
# Prints one PASS/FAIL line per check and exits non-zero if any check failed.
# Needs bash, curl and jq only.
#
# Without apiKey it checks the anonymous schema: the kit fields answer, an unknown culture is
# UNKNOWN_CULTURE, and the generic upstream fields (contentByRoute, createToken) do not exist.
# With apiKey (the site's SplatDev:GraphQL:ApiKey) it checks the credentialed schema: the kit
# fields still answer anonymously and with bogus credentials, contentByRoute refuses an anonymous
# caller and a token without its scope, createToken refuses a caller without the key and issues a token with it, that token
# opens contentByRoute, and a server error carries no exception details.
#
# Environment:
#   GRAPHQL_PATH=/graphql   endpoint path (SplatDev:GraphQL:Path)
#   EXPECT_IDE=1|0          also check that GET <path> as a browser serves the IDE (1) or not (0)
#   SMOKE_FIXTURE=1         also assert the exact content seeded by the Umbraco 17 baseline's
#                           test-environments/Umbraco17.Baseline/Fixtures/GraphQLSmokeFixtureComposer.cs
#
# The fixture (Umbraco 17 baseline, en-US default language) is seeded at startup when the site runs
# with GRAPHQL_SMOKE_FIXTURE=1, idempotently:
#   1. languages es-ES and pt-BR are added if missing;
#   2. doc types kitFixtureFolder (invariant), kitCourse (varies by culture: invariant `category`,
#      culture-variant `summary`) and kitTestimonial (invariant: `quote`, `authorName`);
#   3. at the root: "GraphQL Fixture A" and "GraphQL Fixture B" folders, both published;
#      under A: "Course Draft" (saved, never published), then "Course Bilingual" (published en-US and
#      pt-BR); under B: "Course English Only" (published en-US, its pt-BR variant saved only);
#   4. at the root: "Testimonial Published" (published) and "Testimonial Draft" (saved, never published);
#   5. "GraphQL Fixture Protected" (published, member-only public access rule) holding "Course Protected"
#      (published en-US, category fixture-protected): absent, because an ancestor is protected;
#   6. "Member Holder" (kitFixtureMemberHolder, published): its `owner` member picker points at a member;
#   7. "GraphQL Fixture Domains" (domains /fx-en = en-US, /fx-pt = pt-BR) holding "Article Domains"
#      (kitArticle, published en-US and pt-BR as "Artigo Dominios");
#   8. a test-site-only `fixturePreviewProbe` field, the positive control for preview and public access.
# A later kit plan replaces this fixture with YAML-defined content.
#
# Running it against the baseline (start, check and stop in one shell; see the report of the
# plan that added this script for the exact commands):
#   dotnet build test-environments/Umbraco17.Baseline
#   cd test-environments/Umbraco17.Baseline && GRAPHQL_SMOKE_FIXTURE=1 dotnet run --no-build --no-launch-profile &
#   ... wait for :5000 ...
#   EXPECT_IDE=1 SMOKE_FIXTURE=1 tools/graphql-smoke.sh http://127.0.0.1:5000
# and for the credentialed schema restart the site with SplatDev__GraphQL__ApiKey (>= 32 chars),
# SplatDev__GraphQL__Secret (>= 64 chars) and SplatDev__GraphQL__EnableIde=false, then:
#   EXPECT_IDE=0 SMOKE_FIXTURE=1 tools/graphql-smoke.sh http://127.0.0.1:5000 "$API_KEY"
set -u

BASE="${1:?usage: graphql-smoke.sh <baseUrl> [apiKey]}"
API_KEY="${2:-}"
URL="${BASE%/}${GRAPHQL_PATH:-/graphql}"
FAILS=0
CHECKS=0

pass() { CHECKS=$((CHECKS + 1)); echo "PASS  $1"; }
fail() { CHECKS=$((CHECKS + 1)); FAILS=$((FAILS + 1)); echo "FAIL  $1${2:+ :: $2}"; }

# gql <query> [curl header args...] -> sets STATUS and BODY
gql() {
  local query="$1"; shift
  local out
  out=$(curl -s -w '\n%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' "$@" \
    --data "$(jq -nc --arg q "$query" '{query: $q}')")
  STATUS="${out##*$'\n'}"
  BODY="${out%$'\n'*}"
}

# check <name> <jq filter that must be true on BODY>
check() {
  local name="$1" filter="$2"
  if [ "$(printf '%s' "$BODY" | jq -r "$filter" 2>/dev/null)" = "true" ]; then
    pass "$name"
  else
    fail "$name" "HTTP $STATUS $(printf '%s' "$BODY" | head -c 400)"
  fi
}

ok_data='(.errors == null) and (.data != null)'

# --- Generic, anonymous -------------------------------------------------------------------------
gql '{ __typename }'
check "endpoint answers a query" '.data.__typename == "Query"'

# Introspection is off outside Development (HotChocolate's default), so every field is queried
# directly instead: this one query fails if any of the seven kit fields is missing.
gql '{ courses { key name url category summary } caseStudies { name } articles { name } pricingPlans { name } testimonials { quote authorName } changelog { version title } appConfig { iosStoreUrl } }'
check "all seven kit fields exist and answer anonymously" "$ok_data"

gql '{ courses(culture: "fr-FR") { name } }'
check "unknown culture is UNKNOWN_CULTURE" '.errors[0].extensions.code == "UNKNOWN_CULTURE"'

gql '{ courses(first: 1000) { name } }'
check "first is clamped, not rejected" "$ok_data"

# Every kit field costs 100 against a field-cost limit of 1000, so an operation that aliases a kit field
# twelve times is refused before any resolver runs. The seven-field query above (cost 801) still passed.
gql "{ $(for i in $(seq 1 12); do printf 'a%s: courses { name } ' "$i"; done) }"
echo "      cost error as returned: $(printf '%s' "$BODY" | jq -c '[.errors[]? | {message, code: .extensions.code}]')"
check "alias amplification is rejected by cost (12 aliased courses)" \
  '.data == null and (.errors | length > 0) and (.errors[0].message | test("cost"; "i"))'

gql "query { ...F } fragment F on Query { $(for i in $(seq 1 25); do printf 't%s: __typename ' "$i"; done) }"
check "root-field cap counts fields behind fragments (25 > 20)" \
  '.data == null and .errors[0].extensions.code == "MAX_ROOT_FIELDS_EXCEEDED"'

gql '{ courses(first: 1) { url } }'
check "kit URLs are absolute" '(.data.courses | length) == 0 or (.data.courses[0].url | test("^https?://"))'

# --- Fixture content ----------------------------------------------------------------------------
if [ "${SMOKE_FIXTURE:-}" = 1 ]; then
  gql '{ courses { name } }'
  check "fixture: en-US courses are the two published, in tree order" \
    '[.data.courses[].name] == ["Course Bilingual", "Course English Only"]'

  gql '{ courses(culture: "pt-BR") { name category summary } }'
  check "fixture: pt-BR courses are the one published in pt-BR" \
    '.data.courses == [{"name": "Curso Bilingue", "category": "fixture-bilingual", "summary": "Curso Bilingue summary"}]'

  gql '{ courses(culture: "es-ES") { name } }'
  check "fixture: es-ES (known, nothing published) is an empty list" '.errors == null and .data.courses == []'

  gql '{ courses(category: "fixture-english") { name } }'
  check "fixture: category filter" '[.data.courses[].name] == ["Course English Only"]'

  gql '{ testimonials { quote authorName } }'
  check "fixture: unpublished invariant testimonial is absent" \
    '.data.testimonials == [{"quote": "Published quote", "authorName": "Ada Published"}]'

  # Positive control first: the node is published and protected, so its absence below means something.
  gql '{ fixturePreviewProbe { inPreviewMode protectedCourseIsPublishedAndProtected } }'
  check "fixture control: Course Protected is published and under a protected folder" \
    '.data.fixturePreviewProbe.protectedCourseIsPublishedAndProtected == true'
  check "fixture control: an anonymous /graphql request is not in preview" \
    '.data.fixturePreviewProbe.inPreviewMode == false'

  gql '{ courses(category: "fixture-protected") { name } }'
  check "fixture: member-protected course is absent" '.errors == null and .data.courses == []'

  ORIGIN="${BASE%/}"
  gql '{ courses { name url } }'
  check "fixture: course URL is absolute ($ORIGIN/course-bilingual/)" \
    "[.data.courses[] | select(.name == \"Course Bilingual\") | .url] == [\"$ORIGIN/course-bilingual/\"]"

  gql '{ en: articles(culture: "en-US") { name url } pt: articles(culture: "pt-BR") { name url } }'
  echo "      article URLs: $(printf '%s' "$BODY" | jq -c '.data')"
  check "fixture: en-US article URL is absolute, under the en-US domain" \
    "[.data.en[] | select(.name == \"Article Domains\") | .url] == [\"$ORIGIN/fx-en/article-domains/\"]"
  check "fixture: pt-BR article URL is absolute, under the pt-BR domain" \
    "[.data.pt[] | select(.name == \"Artigo Dominios\") | .url] == [\"$ORIGIN/fx-pt/artigo-dominios/\"]"
fi

# --- IDE ----------------------------------------------------------------------------------------
if [ -n "${EXPECT_IDE:-}" ]; then
  ide_code=$(curl -sL -o "${TMPDIR:-/tmp}/graphql-smoke-ide.$$" -w '%{http_code}' -H 'Accept: text/html' "$URL")
  if grep -qi '<title>Nitro IDE</title>' "${TMPDIR:-/tmp}/graphql-smoke-ide.$$"; then ide=1; else ide=0; fi
  rm -f "${TMPDIR:-/tmp}/graphql-smoke-ide.$$"
  if [ "$ide" = "$EXPECT_IDE" ]; then pass "IDE served = $EXPECT_IDE (GET as browser: HTTP $ide_code)"
  else fail "IDE served = $EXPECT_IDE" "got HTML=$ide, HTTP $ide_code"; fi
fi

# --- Schema mode --------------------------------------------------------------------------------
if [ -z "$API_KEY" ]; then
  gql '{ contentByRoute(route: "/") { name } }'
  check "no credentials: contentByRoute does not exist" \
    '.errors[0].message | test("does not exist")'

  gql 'mutation { createToken(claims: []) { token } }'
  check "no credentials: createToken does not exist" \
    '.data == null and (.errors[0].message | test("does not exist|does not support|not supported|not defined"; "i"))'
else
  gql '{ contentByRoute(route: "/") { name } }'
  echo "      anonymous contentByRoute code: $(printf '%s' "$BODY" | jq -c '[.errors[]?.extensions.code]')"
  # HotChocolate reports a caller with no identity as AUTH_NOT_AUTHENTICATED; AUTH_NOT_AUTHORIZED is
  # for an authenticated caller that lacks the scope, checked below with a media-only token.
  check "credentials: anonymous contentByRoute is denied (AUTH_NOT_AUTHENTICATED)" \
    '.data.contentByRoute == null and .errors[0].extensions.code == "AUTH_NOT_AUTHENTICATED"'

  gql '{ courses { name } }' -H 'X-UHeadless-Api-Key: wrong-key'
  check "credentials: kit field answers with a wrong API key header" "$ok_data"

  gql '{ courses { name } }' -H 'X-UHeadless-Token: Bearer garbage'
  check "credentials: kit field answers with a garbage token header" "$ok_data"

  token_mutation='mutation { createToken(claims: [{ name: "headless-scope", value: "global.content.read" }]) { token header prefix expires } }'
  gql "$token_mutation"
  check "credentials: createToken without the API key is denied" \
    '(.data == null or .data.createToken == null) and (.errors[0].extensions.code | startswith("AUTH_"))'

  gql "$token_mutation" -H "X-UHeadless-Api-Key: $API_KEY"
  check "credentials: createToken with the API key issues a token" \
    '.errors == null and (.data.createToken.token | length > 20) and .data.createToken.header == "X-UHeadless-Token"'
  TOKEN=$(printf '%s' "$BODY" | jq -r '.data.createToken.token // empty')

  # Kit URLs are absolute; contentByRoute takes the path.
  ROUTE=$(curl -s -X POST "$URL" -H 'Content-Type: application/json' \
    --data '{"query":"{ courses { url } }"}' | jq -r '.data.courses[0].url // "/"' | sed -E 's#^https?://[^/]+##')
  gql "{ contentByRoute(route: \"$ROUTE\") { name urlSegment statusCode } }" -H "X-UHeadless-Token: Bearer $TOKEN"
  check "credentials: token opens contentByRoute ($ROUTE)" \
    '.errors == null and .data.contentByRoute != null'

  gql 'mutation { createToken(claims: [{ name: "headless-scope", value: "global.media.read" }]) { token } }' -H "X-UHeadless-Api-Key: $API_KEY"
  MEDIA_TOKEN=$(printf '%s' "$BODY" | jq -r '.data.createToken.token // empty')
  gql "{ contentByRoute(route: \"$ROUTE\") { name } }" -H "X-UHeadless-Token: Bearer $MEDIA_TOKEN"
  check "credentials: a media-only token is refused contentByRoute (AUTH_NOT_AUTHORIZED)" \
    '.data.contentByRoute == null and .errors[0].extensions.code == "AUTH_NOT_AUTHORIZED"'

  if [ "${SMOKE_FIXTURE:-}" = 1 ]; then
    # Member data is never exposed, whatever the token claims (ruling R10).
    gql 'mutation { createToken(claims: [{ name: "headless-scope", value: "global.content.read" }, { name: "headless-scope", value: "global.member.read" }, { name: "headless-scope", value: "property.values.member.picker" }]) { token } }' -H "X-UHeadless-Api-Key: $API_KEY"
    MEMBER_TOKEN=$(printf '%s' "$BODY" | jq -r '.data.createToken.token // empty')
    HOLDER='6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d0a'
    gql "{ contentByGuid(id: \"$HOLDER\") { name properties { ... on KitFixtureMemberHolder { owner { __typename } } } } }" -H "X-UHeadless-Token: Bearer $MEMBER_TOKEN"
    check "credentials control: member-scoped token reads the holder and its member picker property" \
      '.errors == null and .data.contentByGuid.name == "Member Holder" and .data.contentByGuid.properties.owner.__typename == "MemberPicker"'
    gql "{ contentByGuid(id: \"$HOLDER\") { name properties { ... on KitFixtureMemberHolder { owner { members { name } } } } } }" -H "X-UHeadless-Token: Bearer $MEMBER_TOKEN"
    echo "      members as returned: $(printf '%s' "$BODY" | jq -c '{errors: [.errors[]? | {code: .extensions.code, path}], data}')"
    check "credentials: member data is denied even to a member-scoped token" \
      '([.errors[]? | select(.extensions.code == "AUTH_NOT_AUTHORIZED" and (.path | index("members")))] | length > 0) and ([.. | objects | select(has("members")) | .members | select(. != null)] | length == 0) and (tostring | test("Fixture Member") | not)'
  fi

  gql '{ contentByRoute(route: "") { name } }' -H "X-UHeadless-Token: Bearer $TOKEN"
  echo "      server error as returned: $(printf '%s' "$BODY" | jq -c '.errors')"
  # .path is set only on execution errors, so a schema validation error cannot pass this check.
  check "credentials: server error carries no exception details" \
    '(.errors | length > 0) and (.errors[0].path != null) and ([.errors[] | .extensions // {} | has("exception") or has("stackTrace")] | any | not) and ([.errors[].message] | map(test("Exception|   at ")) | any | not)'
fi

echo "$((CHECKS - FAILS))/$CHECKS checks passed"
[ "$FAILS" -eq 0 ]
