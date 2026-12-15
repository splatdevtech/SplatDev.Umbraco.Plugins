# Umbraco startup kits (Corporate, Clinic & Academy, SaaS + App) — design

_Date: 2026-12-10 · Status: draft, awaiting approval_
_Visual directions: https://claude.ai/artifact/3TiWnNk6z6fA4shW8EdAiH (approved as the starting look)_

## Intent

Three reusable Umbraco 17 starter kits that SplatDev can install for a new client and have a
credible site on day one, each published to NuGet and the Umbraco Marketplace:

1. **Corporate** — based on SplatDev's own site; an upgrade of the existing
   `SplatDev.Umbraco.Themes.Corporate` rather than a new package.
2. **Clinic & Academy** — generalised from the Derma Inova Umbraco 17 site
   (`splatdevtech/derma-inova-web`, live at dermainova.splatdev.tech): an aesthetic clinic that
   also sells professional courses.
3. **SaaS + App** — new: a landing site for a SaaS product that also ships iOS and Android apps.

Content is served **hybrid**: Umbraco renders every page (SEO, first paint), and Lit web
components fetch their dynamic data through a GraphQL API (HotChocolate). **Every section of every
kit is a Lit component** (decided 2026-12-11): Razor is a thin shell that emits the components and
puts the editor's content into their slots, so porting a kit to another front end (a headless site,
the mobile apps' web views) reuses the components unchanged instead of converting Razor markup. The same API is what a
client's mobile apps read, which is the reason GraphQL is in scope at all.

## Goals

- One shared front-end core so nav, footer, consent banner, buttons, tokens and the GraphQL client
  are written and fixed once.
- A GraphQL package SplatDev owns, forked from `Nikcio.UHeadless`, that works the moment it is
  installed (no `Program.cs` edits).
- Every kit's schema (data types, document types, templates) defined in YAML and installed by
  `SplatDev.Umbraco.Plugins.Yaml2Schema`, like every existing theme.
- Brand-neutral: colours, fonts and copy changeable by an editor or a CSS-variable override,
  without forking the kit.

## Non-goals

- Umbraco 13 support for anything new (Umbraco 13 LTS ends December 2026). The existing
  multi-target themes keep working on 13 unchanged.
- The iOS/Android apps themselves. The SaaS kit provides the API and content they need, not apps.
- Migrating the live Derma Inova site onto the Clinic kit. It stays its own repo; moving it is a
  later, separate decision.
- A fully headless front end (Next.js/Astro). Rejected in favour of hybrid.
- Touching `Themes.Landing` or the other six themes beyond what the Base change forces.

## Anti-goals (would be a failure even if it technically works)

- A kit that renders but whose GraphQL sections fail silently into an empty state. A failed
  fetch must render the server-rendered fallback content or a visible error, never "no items".
- A Base change that breaks any existing theme on Umbraco 13.
- A GraphQL endpoint that exposes unpublished content, members or anything beyond what the
  public site already shows, without authentication.
- Derma Inova's brand, copy, photos or Portuguese text left in the generic Clinic kit.
- A package missing from `SplatDev.Core.sln` and silently dropped from releases (see CLAUDE.md).

## Constraints

- Umbraco 17.8.2 / `net10.0`, matching the repo's pinned version. New packages target `net10.0`
  only — a deliberate exception to the repo's `net8.0;net10.0` pattern.
- `Themes.Base` and every existing theme become `net10.0` only (see Calls made: Umbraco 13 is excluded).
- Naming per `ARCHITECTURE.md`; every new project in `SplatDev.Core.sln`, survives the CI
  `grep -v` filter, and has a README with `## Changelog`.
- Static assets ship as embedded `App_Plugins/**` with the generated
  `EmbeddedAppPluginsComposer` (compose, never assign, the file provider).
- UHeadless is MIT: keep its `LICENSE` and copyright notice, and record the upstream tag/commit.

## Approaches considered

**Front-end sharing**

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Each kit ships its own full component set (as Derma does today) | Self-contained, but nav/footer/consent/client written three times | rejected |
| **B** | **Shared Lit core in `Themes.Base`; kits add only their sections and tokens** | One more package to version in step with the kits | **chosen** |
| C | One kit package with three presets | Least code; designs differ structurally, presets fill with special cases | rejected |

**Where the GraphQL fork lives**

| | Approach | Trade-off | Decision |
|---|---|---|---|
| **A** | **Vendor UHeadless 10.x source into this monorepo** | Publishes through the existing pipeline; upstream fixes merged by hand | **chosen** |
| B | GitHub fork as a git submodule | Easy upstream merges; submodules fight the restore-once `publish.yml` | rejected |

## Design

### Packages

| Package | Kind | Target | Depends on |
|---|---|---|---|
| `SplatDev.Umbraco.Headless.GraphQL` (new) | fork of `Nikcio.UHeadless` v10.1.0 | net10.0 | HotChocolate 15.x, Umbraco 17 |
| `SplatDev.Umbraco.Themes.Base` 2.0 | existing; gains the client-side Lit core | net10.0 | Yaml2Schema |
| `SplatDev.Umbraco.Themes.Corporate` 2.0 | existing; rebuilt | net10.0 | Base 2.0, GraphQL |
| `SplatDev.Umbraco.Themes.Clinic` 1.0 (new) | from derma-inova-web | net10.0 | Base 2.0, GraphQL |
| `SplatDev.Umbraco.Themes.Saas` 1.0 (new) | new | net10.0 | Base 2.0, GraphQL |

Corporate 1.1.1 stays on NuGet for Umbraco 13 sites; 2.0's README and changelog say it is
Umbraco 17-only. (Per CLAUDE.md, `unlist-old-versions.yml` keeps only the shipped `<Version>`
listed, so 1.1.1 will be unlisted after 2.0 ships — 13 sites that already reference it keep
restoring it. Acceptable; noted so nobody is surprised.)

### GraphQL package (`SplatDev.Umbraco.Headless.GraphQL`)

- Source: `nikcio/Nikcio.UHeadless` tag `v10.1.0` (commit `3775ede0dd7f…`), `src/Nikcio.UHeadless`
  and `src/Nikcio.UHeadless.UnitTests`. Integration tests and LegacyModels are not brought over.
  Namespace renamed to `SplatDev.Umbraco.Headless.GraphQL`; `LICENSE` and an `UPSTREAM.md`
  (tag, commit, date, list of local changes) kept at the project root.
- **Auto-registration**: an `IComposer` calls the equivalent of `AddUHeadless(...)` with defaults
  and maps the endpoint at `/graphql`, so installing the package is enough. Options bind from
  `appsettings` section `SplatDev:GraphQL` (endpoint path, enable Banana Cake Pop/Nitro IDE,
  max depth, API keys).
- **Auth model**: anonymous queries are limited to **published** content and media (what the public
  site shows). Preview, member data and anything unpublished require an API key header or a
  backoffice token. Default is read-only; mutations are out of scope.
- **Kit extensions** (what we expand on): typed query fields the kits need so components don't
  walk generic property bags — `courses(category, first, after)`, `caseStudies(industry)`,
  `articles(first)`, `pricingPlans`, `testimonials(kind)`, `appConfig` (store URLs, minimum app
  version, feature flags) and `changelog(first)`. Each resolves from the YAML-defined doc types.
- Query depth/complexity limits and persisted-query support on, to keep the public endpoint cheap.

### Shared front-end core (in `Themes.Base`, net10.0)

- `client/` (Lit 3 + TypeScript + Vite library mode) → `App_Plugins/ThemesBase/dist/core.js`,
  embedded and served like every plugin.
- Components, prefixed `sd-`: `sd-nav`, `sd-footer`, `sd-consent-banner` (LGPD/GDPR),
  `sd-button`, `sd-section`, `sd-marquee`, `sd-before-after`, `sd-faq`, `sd-store-badges`.
- `gql.ts`: a small fetch-based client (no Apollo) with typed queries, in-memory cache and the
  fallback rule from Anti-goals: on error the component keeps its server-rendered children and
  logs; it never swaps them for an empty state.
- **Tokens**: CSS custom properties (`--sd-color-primary`, `--sd-font-display`, radii, spacing)
  set by each kit and overridable per site from a `siteSettings` doc type (brand colour, logo,
  fonts) rendered into a `<style>` block by `_Layout.cshtml`.
- **Every section is a Lit component, content in slots.** A component owns layout, styling
  (shadow DOM, tokens) and behaviour; Razor writes the content as semantic light-DOM children
  assigned to named slots (`<h2 slot="title">`, `<p slot="lead">`, `<img slot="media">`). Crawlers
  and no-JS visitors read the light DOM, so nothing is lost before or without hydration. Razor
  views contain no layout markup of their own beyond the page shell (`_Layout.cshtml`: head,
  tokens, `sd-nav`, `<main>`, `sd-footer`).
- **Dynamic sections**: Razor renders the first page of items into the slot as real markup, then
  the component refreshes them through GraphQL (filters, paging, culture). On error it keeps the
  server-rendered items (Anti-goals rule).

### The kits

Each kit: `Config/umbraco.yml` (Yaml2Schema), Razor views, its own `client/` with kit-specific
sections, tokens, a composer, sample content (see below), README + Changelog + marketplace JSON.

**Corporate 2.0** — look from the canvas board "Corporate": SplatDev violet `#8056D1` on
`#0a0a0a`, Zalando Sans. Keeps the current doc types (`corporateRoot`, `homePage`, `aboutPage`,
`servicesPage`, `teamPage`, `contactPage`, `standardPage`) and adds `caseStudy`, `article`.
GraphQL sections: selected work (filter by industry), latest insights.

**Clinic & Academy 1.0** — look from the "Clinic" board: terracotta `#c06544`, warm neutrals,
Cormorant Garamond over Jost. Pages mirror derma-inova-web: home, about, treatments, courses,
course detail, contact. Its uSync schema is converted to YAML; `di-*` components become
`clinic-*` or move to the core; every Derma-specific string, image and number becomes editable
content. WhatsApp CTA is a setting. GraphQL sections: course catalogue (filter, dates, seats),
testimonials.

**SaaS + App 1.0** — look from the "SaaS" board: `#0e1116` ink, cobalt `#2563eb`, Space Grotesk
over Inter. Pages: landing, pricing, changelog, legal (privacy/terms), download (store
redirect by user agent, used by the QR code). GraphQL: pricing plans (monthly/yearly), changelog,
`appConfig` — the last two consumed by the mobile apps too.

### YAML

All three kits' schemas live in `Config/umbraco.yml` from the start (Corporate already does).
The Clinic conversion from uSync is the one real migration. Where Yaml2Schema lacks something a
kit needs (e.g. Block Grid areas, if unsupported), it is added to Yaml2Schema rather than worked
around in the kit.

### Languages

English (`en-US`), Spanish (`es-ES`) and Portuguese (`pt-BR`) from the start. Content doc types
vary by culture in the YAML (settings and layout-only properties stay invariant); each kit's
installer creates the three languages if missing, English as default. Every GraphQL field takes
an optional `culture` argument, defaulting to the request's culture. UI strings in the Lit
components (buttons, labels, consent banner, store badges) come from Umbraco dictionary items
rendered into the page, not hard-coded, with all three languages shipped. Sample content ships
in all three. More languages are an editor task, not a code change.

### Corporate 2.0 is for new sites

Corporate 2.0 is a generic, MIT-licensed community theme for new installs. There is no in-place
upgrade path from 1.x: 1.x sites stay on 1.1.1, and the README says so. SplatDev's own site
(`SplatDev Corporate v17 2026`) is not touched; it is only the visual reference.

### Sample content

Each kit installs optional demo content (bracketed placeholders, no invented facts, matching the
canvas) behind a setting, off by default in production, so a fresh install shows a complete site.

### Verification

- Unit tests: GraphQL resolvers and auth rules (anonymous cannot read unpublished/preview).
- Install each kit into `test-environments/Umbraco17.Baseline`; `capture-dashboards` style
  Playwright pass per kit: every page renders, every GraphQL section returns data, a forced
  GraphQL failure leaves server content visible.
- Base change: existing themes build and render on both 13 and 17 baselines.
- Manifest check per CLAUDE.md (`/umbraco/management/api/v1/manifest/manifest/private`) where a
  kit registers backoffice extensions.

## Decided by the user

- Hybrid rendering; Umbraco 17 only for the new work.
- Fork `Nikcio.UHeadless` (MIT) and expand it, vendored into this repo.
- Shared core in `Themes.Base`, using the GraphQL fork.
- Improve the existing Corporate theme instead of a new corporate kit.
- Clinic kit based on the Derma Inova Umbraco site (derma-inova-web).
- All schemas via YAML / Yaml2Schema.
- The three visual directions on the canvas as the starting look.
- Languages: English, Spanish and Portuguese for now.
- Corporate 2.0 is a generic community theme for new sites; splatdev.com stays as it is.

## Calls made by Claude (open to correction)

- **GraphQL is opt-in per kit, not per Base.** Base ships only the client-side core (`gql.ts` and
  components); the `SplatDev.Umbraco.Headless.GraphQL` package reference lives in the three kits.
  Upgrading Base never adds a `/graphql` endpoint to a Blog/Hotel/… site.
- **Anonymous scope = the kit's typed fields only** (`courses`, `caseStudies`, `articles`,
  `pricingPlans`, `testimonials`, `appConfig`, `changelog`). UHeadless's generic node/property
  queries require an API key, because they would expose settings nodes, unrendered fields and
  member-restricted pages. Auth tests prove both halves.
- **Persisted queries are an optional speed-up**, not enforced; no build-time query extraction.
- **Course dates and seats are editor-entered properties** (start date, class size, optional
  "seats left" number) plus an external purchase/enrol URL (Derma uses Hotmart). No enrolment
  records or booking, consistent with read-only GraphQL.
- **Only the new kits use Base's `_Layout.cshtml`** and the `siteSettings` tokens. The existing
  themes keep their own layouts (`Layout = null`) and are not changed.
- **One kit per site.** Kits are not designed to install side by side; the composer logs an error
  and skips install if another kit's root doc type is present. Data-type alias clashes between
  Base and kits are resolved by kits reusing Base's aliases rather than redefining them.
- **Clinic is a re-architecture, not a port.** Derma's components are whole pages rendered in
  shadow DOM from attribute JSON; the kit splits them into light-DOM sections that Razor renders
  first. Estimate accordingly.
- Package names and versions in the table above; `Themes.Landing` untouched.
- Fork base is v10.1.0, the latest Umbraco 17 line; HotChocolate stays on 15.x.
- Anonymous GraphQL = published content only; read-only; API key for anything more.
- Sample copy uses bracketed placeholders, never Derma's real text or invented figures.
- Component prefix `sd-` for core, `corp-`/`clinic-`/`saas-` per kit.
- **Lit scope is the three kits only** (decided 2026-12-11). The eight existing themes (Blog,
  Commerce, Conference, Corporate 1.x, Forum, Hotel, Landing, Portfolio) stay Razor-rendered.
- **Umbraco 13 is excluded from all themes** (decided 2026-12-11, supersedes "Base keeps net8.0").
  `Themes.Base` and all eight existing themes become `net10.0` / Umbraco 17 only, each with a major
  version bump and a changelog line; `SplatDev.Umbraco.Themes.Tests` moves to `net10.0`. Their
  current versions stay on NuGet for Umbraco 13 sites.
- **GraphQL contract as shipped** in `SplatDev.Umbraco.Headless.GraphQL` 1.0.0 (PR #243) supersedes
  the field list above where they differ: paging is `first`/`skip` (no `after`), output types are
  `SplatKit<Name>`, URLs are absolute in the requested culture (rich-text links excepted). See the
  package README.

- **Corporate 2.0 aliases are prefixed `corp*`** (decided 2026-12-12), not the 1.x names: Base already
  owns `homePage`/`standardPage` and the `home`/`standardPage` templates, and Yaml2Schema silently skips an
  existing alias, so reusing them would render Base's view. Case studies, articles and testimonials use the
  GraphQL contract's `kitCaseStudy`/`kitArticle`/`kitTestimonial`. No upgrade path exists, so nothing is lost.
- **Yaml2Schema gains culture variation and typed config** (1.3.0) before any kit uses them, per the YAML rule above.

## Left to the builder

- Exact GraphQL type names and field shapes beyond the queries listed.
- Vite config details, caching strategy in `gql.ts`.
- Splitting the work into PRs (one per package is the expected shape, GraphQL first).
