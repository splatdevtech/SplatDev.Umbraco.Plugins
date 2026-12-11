# SplatDev.Umbraco.Headless.GraphQL

A GraphQL endpoint for Umbraco 17 that a headless front end can read without any setup on the server beyond installing the package. It serves the content of the SplatDev startup kits (courses, case studies, articles, pricing plans, testimonials, a changelog and a mobile app config) to anonymous callers, published content only. When you configure an API key and a secret it also exposes the generic content and media queries of [Nikcio.UHeadless](https://github.com/nikcio/Nikcio.UHeadless), which this package is forked from, behind a token.

## Compatibility

| Umbraco | .NET | Package Version |
| --- | --- | --- |
| 17.x | net10.0 | 1.0.0 |

Built on HotChocolate 15.1. Umbraco 13 is not supported.

## Installation

```bash
dotnet add package SplatDev.Umbraco.Headless.GraphQL
```

That is all. The package registers itself through a composer and maps the endpoint at `/graphql`; there is nothing to add to `Program.cs`.

## Settings

All settings live under `SplatDev:GraphQL` in `appsettings.json` (or the matching environment variables, `SplatDev__GraphQL__ApiKey` and so on).

| Setting | Default | What it does |
| --- | --- | --- |
| `Enabled` | `true` | `false` registers nothing and maps no endpoint. |
| `Path` | `/graphql` | Route the endpoint is mapped at. |
| `ApiKey` | none | Key that mints tokens for the generic queries. At least 32 characters. |
| `Secret` | none | JWT signing secret. At least 64 characters. |
| `EnableIde` | `false` | Serves the Nitro GraphQL IDE when the endpoint is opened in a browser. Turn it on in development only. |
| `MaxDepth` | `10` | Deepest query the server will run. |
| `MaxRootFields` | `20` | Most root fields one operation may select, counting aliases and fields inside fragments. |
| `MaxFieldCost` | `1000` | Highest field cost one operation may reach (HotChocolate cost analysis). Each kit field costs 100. |

```json
{
  "SplatDev": {
    "GraphQL": {
      "EnableIde": true
    }
  }
}
```

`ApiKey` and `Secret` work as a pair: with only one of them set, the site runs as if neither were, and logs a warning at startup saying which one is missing. A secret shorter than 64 characters or an API key shorter than 32 stops the site at startup rather than quietly running without the generic queries. Keep both out of source control; set them as environment variables or in a secret store.

## Anonymous kit fields

These fields need no key or token. Every one takes an optional `culture` (an ISO code such as `pt-BR`); without it the site's default language is used, and a culture the site does not have is an error with code `UNKNOWN_CULTURE`.

- **Paging.** Every list except `pricingPlans` takes `first` and `skip` (offset paging). `first` is clamped to 1–100 rather than rejected, and a negative `skip` counts as 0. There is no cursor (`after`) argument: offset paging replaced it.
- **URLs are absolute** (`https://your-site/...`) and in the requested culture. That covers a node's own `url` and the URL properties (`imageUrl`, `photoUrl`, `enrolUrl`, `ctaUrl` and the store URLs) when they hold a content picker, media picker or multi-URL picker; a picked content or media link is re-resolved in the requested culture and keeps its query string and anchor. A link inside rich text is left as Umbraco renders it.
- **Dates** (`startDate`, `publishDate`, `releaseDate`) are returned as stored: the site's local time, with no time zone.
- **Output type names** are prefixed so that, without keys, they cannot clash with a site's own document types (with keys, UHeadless also generates one type per document type, so a document type aliased `splatKitCourse` or `contentItem` stops the site at startup): `SplatKitCourse`, `SplatKitCaseStudy`, `SplatKitArticle`, `SplatKitPricingPlan`, `SplatKitTestimonial`, `SplatKitChangelogEntry` and `SplatKitAppConfig`. Field names are unprefixed.

Each field reads one document type, and the property aliases are the field names shown. Document type aliases: `kitCourse`, `kitCaseStudy`, `kitArticle`, `kitPricingPlan`, `kitTestimonial`, `kitChangelogEntry`, `kitAppConfig`.

**`courses`** — in tree order; filter by `category`, page with `first` (default 20) and `skip`.

```graphql
{ courses(culture: "en-US", category: "design", first: 10) { name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl } }
```

**`caseStudies`** — in tree order; filter by `industry`, page with `first` and `skip`.

```graphql
{ caseStudies(industry: "healthcare") { name url industry summary imageUrl } }
```

**`articles`** — newest `publishDate` first, undated last; page with `first` (default 10) and `skip`.

```graphql
{ articles(first: 5) { name url summary imageUrl publishDate } }
```

**`pricingPlans`** — in tree order; no paging.

```graphql
{ pricingPlans { name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl } }
```

**`testimonials`** — in tree order; filter by `kind`, page with `first` and `skip`.

```graphql
{ testimonials(kind: "patient", first: 3) { quote authorName authorRole kind photoUrl } }
```

**`changelog`** — newest `releaseDate` first; the node name is the entry's `title`. Page with `first` and `skip`.

```graphql
{ changelog(first: 10) { version title body releaseDate } }
```

**`appConfig`** — the first published app config node, or `null`.

```graphql
{ appConfig { iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags } }
```

## Access rules

- **Published content only.** The kit fields read the published cache and nothing else. A node that was saved but never published, a culture variant that was saved but not published, and anything else you would only see in preview never appear — not even when the request carries a backoffice preview session. This was checked against a live site: a `/graphql` request that carries a logged-in backoffice user's preview cookie really is in preview mode, and the kit fields still return only published content.
- **Protected content is left out.** A node under a page with public access rules (member login) never appears in a kit field, published or not, because the kit fields are anonymous.
- **Generic queries need credentials.** Without `ApiKey` and `Secret` the schema holds the seven kit fields and nothing else: the upstream fields (`contentByRoute`, `contentById`, `mediaAtRoot` and the rest) do not exist, and no type is generated for your document, media or member types, so their aliases and property names are not visible to anyone. With both set, the six content queries and four media queries are added, and each one refuses a caller without a valid token.
- **Member data is never exposed.** There are no member queries in either mode, and with credentials a member picker property's `members` field always answers `AUTH_NOT_AUTHORIZED`, whatever scopes the token carries.
- **Getting a token.** Send the API key in the `X-UHeadless-Api-Key` header to the `createToken` mutation with the scopes you need, then send the token in `X-UHeadless-Token`. Tokens last 30 minutes.

```graphql
# Header: X-UHeadless-Api-Key: <your ApiKey>
mutation {
  createToken(claims: [{ name: "headless-scope", value: "global.content.read" }]) { token expires header prefix }
}
```

```graphql
# Header: X-UHeadless-Token: Bearer <token>
{ contentByRoute(route: "/about/") { url name } }
```

Use `global.media.read` for the media queries, or a single query's own scope (for example `content.by.route.query`) to grant less.

- **Errors are terse.** Server errors never carry exception details or stack traces.

## Limits

Each kit field reads the content tree, so the endpoint bounds what one anonymous request can make it do:

- **Cost.** Every kit field costs 100 and an operation may cost at most `MaxFieldCost` (1000). All seven kit fields in one query cost 801 and are accepted; an operation with more than ten kit fields (for example `{ a: courses b: courses … }`) is refused before anything runs, with error code `HC0047` ("The maximum allowed field cost was exceeded.").
- **Root fields.** At most `MaxRootFields` (20) root fields per operation, counting aliases and fields inside fragments; more is refused with `MAX_ROOT_FIELDS_EXCEEDED`.
- **Depth.** At most `MaxDepth` (10) levels.
- **One read per type.** Within a request each document type is read once per culture, however many fields or aliases ask for it.

## Credits

The generic queries, the token flow and the property model come from [Nikcio.UHeadless](https://github.com/nikcio/Nikcio.UHeadless) 10.1.0 by Nikolaj Brask-Nielsen, used under the MIT licence; its licence ships in this package as `LICENSE`. What was changed in the fork is listed in `UPSTREAM.md` in the repository.

## Changelog

### 1.0.0 — 2026-12-11

First release. A self-registering GraphQL endpoint for Umbraco 17 with anonymous, published-only fields for the startup kits (`courses`, `caseStudies`, `articles`, `pricingPlans`, `testimonials`, `changelog`, `appConfig`), each with an optional culture. With an API key and a secret configured, the Nikcio.UHeadless content and media queries are added behind a token.

- Without keys the schema contains only the kit fields; none of your document, media or member types appear in it, and a document type named like a kit type cannot stop the site from starting.
- Content behind member-only public access is never returned by the kit fields.
- Member data is never exposed: no member queries, and a member picker's members are always denied, even with a token.
- Requests are bounded: a cost limit (each kit field costs 100, at most 1000 per operation), at most 20 root fields per operation and a depth limit. Each document type is read once per request.
- URLs are absolute and in the requested culture. All lists, `testimonials` included, page with `first` and `skip`. `pricingPlans` comes back in tree order.
- A startup warning when only one of `ApiKey` and `Secret` is set.

## License

MIT. Portions © 2021 Nikolaj Brask-Nielsen (Nikcio.UHeadless), MIT; © [SplatDev](https://github.com/splatdevtech).
