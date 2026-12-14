# SplatDev.Umbraco.Themes.Corporate

<!-- screenshot:start -->
<!-- screenshot:end -->

A startup kit for a company or agency website on Umbraco 17: a home page, About, Services, Team, Contact, a generic page, a work section with case studies and an insights section with articles, in English, Spanish and Portuguese. Pages are server-rendered Razor views styled by a small set of Lit web components, built on the kit core in [SplatDev.Umbraco.Themes.Base](../SplatDev.Umbraco.Themes.Base/README.md).

> **For new sites only.** The kit installs its own document types and expects to own the site: only one startup kit can be installed per site (see "One kit per site" below). Add it to a new Umbraco 17 site, not to one that already has content or another theme.

> **Umbraco 13:** 2.x targets Umbraco 17 only. Umbraco 13 sites stay on 1.x: `dotnet add package SplatDev.Umbraco.Themes.Corporate --version 1.1.1`. 2.0 is a new kit, not an upgrade of the 1.x theme: none of the 1.x document types, views or CSS carry over.

## Supported Umbraco Versions

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 17.x | net10.0 | 2.0.0 |

## Installation

```
dotnet add package SplatDev.Umbraco.Themes.Corporate
```

That is all. On the first start, once Umbraco is installed and running, the kit installs itself through Base's `KitInstaller`: the en-US, es-ES and pt-BR languages (missing ones only; your default language is never changed), its data types, document types, templates, Block List element types and dictionary items. It writes `config/themes/corporate/kit-2.0.0.done` when it has finished, so later starts skip it, and logs one line with the result: `Corporate kit: install result Installed` (or `AlreadyInstalled`, `RefusedOtherKit`, `Failed`). A failed install leaves the site running and is retried on the next start (the sample content is not: see below).

The package depends on:

- `SplatDev.Umbraco.Themes.Base` 2.1.0 or later: the page layout, navigation, footer, consent banner, brand settings and `KitInstaller`;
- `SplatDev.Umbraco.Plugins.Yaml2Schema` 1.3.0 or later: creates the schema from the kit's embedded YAML;
- `SplatDev.Umbraco.Headless.GraphQL`: serves the anonymous `/graphql` kit fields the work filter and the insights list read. It is installed with the kit and needs no configuration.

### Sample content

To start from a filled-in site, turn the sample content on before the first start:

```json
{
  "SplatDev": {
    "Themes": {
      "Corporate": { "SampleContent": true }
    }
  }
}
```

(or the environment variable `SplatDev__Themes__Corporate__SampleContent=true`). It is off by default, and only `true` turns it on.

The sample is a published home page with About, Services, Team, Contact and Privacy pages, a work list with three case studies (Retail, Health, Finance), an insights list with three articles and two client testimonials, every page written in en-US, es-ES and pt-BR. Every fact in it is a placeholder in square brackets (`[Company]`, `[Client A]`, `[00]+`), so nothing invented can go live by accident. It has no images: add a hero image, logos and photos in the backoffice. The content is created at most once (`config/themes/corporate/content-2.0.0.attempted`); deleting the pages does not bring them back on the next start.

### Languages and URLs (culture domains)

Umbraco routes a page in a second language only through a culture domain on the home page. Without one, only the default language has URLs: `/es/` and `/pt/` answer 404 and the Spanish and Portuguese pages cannot be reached at all.

When the kit installs its sample content on a site that has **no domains at all**, it assigns relative culture domains to the home page for each kit language the site has other than the default: `/es` → es-ES and `/pt` → pt-BR (and `/en` → en-US when en-US is not the default). The default language stays at `/`. It logs `Corporate kit: assigned sample culture domains /es=es-ES, /pt=pt-BR to 'Home'.` A site that already has any domain is never touched.

Without the sample, or to use host names instead, set the domains yourself: right-click the home page → **Culture and Hostnames**, and add one domain per language, for example `example.com` → en-US, `example.com/es` → es-ES, `example.com/pt` → pt-BR (or `es.example.com`, or relative `/es`).

## Page types

`corpRoot` is the site and the home page at once: it composes Base's `siteRoot` (site name, tagline, navigation, footer, header call to action) and `sdBrandSettings`, plus the home page content. Everything else sits below it.

| Page | Document type | Template | Allowed under |
| --- | --- | --- | --- |
| Home (site root) | `corpRoot` | `corpHome` | root |
| About | `corpAbout` | `corpAbout` | `corpRoot` |
| Services | `corpServices` | `corpServices` | `corpRoot` |
| Team | `corpTeam` | `corpTeam` | `corpRoot` |
| Contact | `corpContact` | `corpContact` | `corpRoot` |
| Page (privacy, terms, …) | `corpPage` | `corpPage` | `corpRoot` |
| Work list | `corpWorkList` | `corpWorkList` | `corpRoot` |
| Case study | `kitCaseStudy` | `corpCaseStudy` | `corpWorkList` |
| Insights list | `corpInsightsList` | `corpInsightsList` | `corpRoot` |
| Article | `kitArticle` | `corpArticle` | `corpInsightsList` |
| Testimonial | `kitTestimonial` | none | `corpRoot` |

Testimonials are data, not pages: they have no template, the home page shows them as quotes, and the navigation and footer leave them out. Block List items (`corpServiceItem`, `corpStatItem`, `corpLogoItem`, `corpTeamMember`) are element types used inside the services, stats, logos and team block lists. The SEO fields (`metaTitle`, `metaDescription`) come from the `corpSeo` composition every page has.

Each template is a one-line wrapper around a view compiled into the package (`/Views/CorpKit/Pages/<Name>.cshtml`), so no view files are copied into your site. To change a page, replace the wrapper's content with your own markup in the backoffice.

## What loads through GraphQL

Every page is complete as server-rendered HTML; GraphQL only refreshes two sections, and a failed request keeps the server-rendered content on screen.

- **Selected work** (`corp-work`, on the home page and the work list): the industry filter buttons call `caseStudies(industry:…)` in the page's culture. With JavaScript off, or if the request fails, the server-rendered cards stay and a visible message says the latest items could not be loaded.
- **Latest insights** (`corp-insights`, on the home page and the insights list): refreshed from `articles(first:…)` after the page loads. A failure is announced to screen readers only, since the server-rendered articles are still correct.

Everything else (hero, services, stats, logos, team, testimonials, contact details, rich text) is plain server-rendered markup. The `caseStudies` and `articles` fields are anonymous and return published content only.

## Rebranding

The kit's colours, fonts and corner radius come from Base's `sdBrandSettings` composition, which `corpRoot` includes: open the home page in the backoffice and set `brandPrimary`, `brandAccent`, `brandInk`, `brandSurface`, `fontDisplay`, `fontBody` and `radius`. The layout writes them as `--sd-*` CSS custom properties, which every `corp-*` and `sd-*` element reads; anything left empty keeps the kit's default. See Base's README for the accepted formats.

The default typeface is Zalando Sans, served from the package itself (`/App_Plugins/ThemesCorporate/dist/fonts/`, SIL Open Font License), so no request goes to a third-party font host before the visitor has consented to anything. To use another font, set `fontDisplay`/`fontBody` and load the font yourself.

## Languages and dictionary

Pages vary by culture: text, rich text, links and block lists are translated per language; images, dates, toggles, logos and the case-study `industry` and testimonial `kind` keys are shared.

Text the views write themselves comes from dictionary items, installed in all three languages. `Corp.ReadMore`, `Corp.AllServices` and `Corp.Footer.Rights` are installed too but not used by the 2.0 views; they are there for your own templates.

| Key | Used for |
| --- | --- |
| `Corp.LearnMore`, `Corp.SeeAllWork`, `Corp.SeeAllInsights` | link labels |
| `Corp.Work.Title`, `Corp.Work.Empty`, `Corp.Insights.Title`, `Corp.TrustedBy` | section headings and the empty-filter message |
| `Corp.Filter.All`, `Corp.Filter.Label` | the work filter's "All" button and its group label |
| `Corp.Error.LoadFailed` | the message shown when a GraphQL refresh fails |
| `Corp.Industry.Retail`, `Corp.Industry.Health`, `Corp.Industry.Finance` | industry labels; add `Corp.Industry.<Value>` for any new industry value |
| `Corp.Consent.Message`, `Corp.Consent.Accept`, `Corp.Consent.Reject`, `Corp.Consent.Label` | the cookie consent banner |

To add a language, add it in Settings → Languages, translate the pages and the `Corp.*` dictionary items, and assign it a domain on the home page (see above).

## One kit per site

Startup kits (Corporate, and the other SplatDev kits built on Base 2.1) each define their own root type and home page, so a site can hold only one. The first kit to install writes its name to `config/themes/kit.lock`; any other kit then refuses to install, logs an error naming both kits and changes nothing. Remove the other kit's package, or start from a new site.

## Known limitations

- **Site settings are single-language.** The site root's tagline, copyright line and header call to action come from Base's `siteRoot`, which does not vary by culture, so they show the same text in every language. Keep them language-neutral (the sample uses `[Tagline]` and `© [Company]`). This will change in a later Base release.
- **Sample links are fixed paths.** The sample's buttons link to fixed per-language paths such as `/contact/`, `/contacto/` and `/contato/`. With the culture domains above, the Spanish and Portuguese pages live under `/es/` and `/pt/` (`/es/contacto/`, `/pt/contato/`), so the sample's Spanish and Portuguese hero and call-to-action buttons (`/contacto/`, `/trabajos/`, `/contato/`, `/trabalhos/`) answer 404. The English ones work. Re-pick each link with the content picker once the site has its final URLs.
- **Block lists in the sample are stored in the pre-Umbraco 15 format.** Umbraco 17.8.2 reads and renders them (services, stats, logos, team); the format will move to the current one in a later Yaml2Schema release.
- **The sample content is attempted once.** If its creation fails part-way (seen on a SQLite site whose other plugins were writing to the database at the same moment: `database is locked`), the pages it did create stay, the rest are not retried, and no culture domains are assigned. Delete what was created and add the content by hand, or start a new site.

## Changelog

### 2.0.0 — 2026-12-14

A new kit, rebuilt from scratch for Umbraco 17; nothing from 1.x carries over. Umbraco 13 sites stay on 1.1.1.

- Home, About, Services, Team, Contact, generic page, work list with case studies and insights list with articles, as `corp*`, `kitCaseStudy` and `kitArticle` document types under one `corpRoot`, which is also the home page.
- Every page varies by culture, and the kit installs en-US, es-ES and pt-BR with translated dictionary items for all the text the views write.
- Pages are server-rendered and styled by `corp-hero`, `corp-card`, `corp-stats`, `corp-quote`, `corp-cta`, `corp-work` and `corp-insights`, on Base's `sd-*` kit core. The work filter and the insights list refresh through GraphQL and keep the server-rendered content if a request fails.
- Colours, fonts and radius are set from the home page's brand settings. The Zalando Sans typeface is served from the package, so nothing is fetched from a third-party host.
- Installed through Base's `KitInstaller`: once per version, one kit per site, and a failed install is retried on the next start without stopping the site.
- Optional sample content in three languages (`SplatDev:Themes:Corporate:SampleContent=true`), with placeholder facts only. When it installs the sample on a site with no domains, the kit also assigns `/es` and `/pt` culture domains to the home page so all three languages have URLs.
- Links picked with a URL Picker render even when the site's picker data type has no item limit. Umbraco 17 ignores the pre-v14 `maxNumberOfItems` setting, so such a picker returns a list, and the hero, call-to-action, team and logo links read as a single link were dropped.

### 2.0.0-preview.1 — 2026-12-11

Targets Umbraco 17 (net10.0) only; Umbraco 13 sites stay on 1.x. A preview: the shared Base 2.0 kit core is in place, and the redesigned Corporate theme ships as 2.0.0.

### 1.1.1 — 2026-12-06

Requires Yaml2Schema 1.2.2, which stops this theme from adding a second copy of a property when another installed theme has already created the same document type. Before, installing two themes that share a type (Contact Page, for example) could leave the site unable to build its models.

### 1.1.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 1.0.7 — 2026-10-28

Documentation only: the README now carries a bug-report link. No code changes.

### 1.0.6 — 2026-08-26

The Marketplace listing declared the category "Website Themes", which is not in the Marketplace's taxonomy, so the whole listing failed validation and the theme showed only its bare NuGet metadata. It is now "Themes & Starter Kits", and the listing carries its screenshots.

### 1.0.5 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.0.4 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.0.2 — 2026-08-22
- This package's README now reaches NuGet. The publish workflow discovered packages by a list of name patterns, and this one matched none of them, so it was never built or pushed by CI — the version on NuGet was placed there by hand before the README was wired up, and no release could refresh it. Discovery is now by prefix, so the package ships whenever the repo is tagged.

## License

MIT — Copyright © 2026 SplatDev

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
