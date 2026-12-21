# SplatDev.Umbraco.Themes.Base

<!-- screenshot:start -->
<!-- screenshot:end -->

**Version:** 2.0.0
**Author:** SplatDev
**License:** MIT

Foundation theme package for Umbraco 17. Provides reusable document types, data types, templates, Razor views, and a CSS design system. All other UmbracoCms themes build on top of this package.

---

> **Umbraco 13:** 2.x targets Umbraco 17 only. Umbraco 13 sites stay on 1.x: `dotnet add package SplatDev.Umbraco.Themes.Base --version 1.1.1`.

## Features

- Base document types: `basePage`, `siteRoot`, `homePage`, `standardPage`
- Element types for navigation and footer columns
- Common data types: text, rich text, image picker, toggle, URL picker, color picker, block lists
- Three Razor templates: `Home`, `StandardPage`, `NotFoundPage`
- Responsive navigation with accessible hamburger menu
- Mobile-first CSS design system with CSS custom properties
- WCAG 2.1 AA accessible focus styles
- 12-column CSS Grid layout system
- Automatic YAML schema installation via `SplatDev.Umbraco.Plugins.Yaml2Schema`

---

## Requirements

| Umbraco Version | .NET Target | Package Version |
|-----------------|-------------|-----------------|
| 17.x            | net10.0     | 2.1.0           |

**NuGet dependency:** `SplatDev.Umbraco.Plugins.Yaml2Schema` 1.3.0+

---

## Installation

### 1. Install via NuGet

```bash
dotnet add package SplatDev.Umbraco.Themes.Base
```

Or via Package Manager Console:

```powershell
Install-Package SplatDev.Umbraco.Themes.Base
```

### 2. Register in your Umbraco application

The package self-registers via `IComposer` — no manual registration is required. When Umbraco starts at `RuntimeLevel.Run` for the first time, `BaseThemeComposer` will:

1. Extract the embedded `Config/umbraco.yml` to `{ContentRoot}/config/themes/base/umbraco.yml`
2. Install data types, document types, and templates into Umbraco
3. Rename the file to `umbraco.yml.done` to prevent re-installation on subsequent starts

### 3. Static assets

Add the CSS link to your `_Layout.cshtml`, or let the included `Views/Shared/_Layout.cshtml` handle it automatically:

```html
<link rel="stylesheet" href="/css/themes/base/base-theme.min.css" />
```

> **Note:** Build the minified CSS from `wwwroot/css/base-theme.css` using your preferred bundler (e.g. Vite, webpack, or a gulp/rollup task). The package ships the un-minified source; reference it directly in development or produce the `.min.css` in CI.

---

## YAML Schema Overview

The schema is defined in `Config/umbraco.yml` and installed automatically on first boot.

### Data Types

| Alias               | Editor                     | Notes                        |
|---------------------|----------------------------|------------------------------|
| `textString`        | `Umbraco.TextBox`          | max 512 chars                |
| `textStringShort`   | `Umbraco.TextBox`          | max 160 chars (SEO fields)   |
| `textArea`          | `Umbraco.TextArea`         | max 2000 chars               |
| `richTextEditor`    | `Umbraco.RichText`         | Full toolbar                 |
| `imagePicker`       | `Umbraco.MediaPicker3`     | Single image                 |
| `multiImagePicker`  | `Umbraco.MediaPicker3`     | Multiple images              |
| `toggle`            | `Umbraco.TrueFalse`        | Boolean                      |
| `urlPicker`         | `Umbraco.MultiUrlPicker`   | Single URL                   |
| `multiUrlPicker`    | `Umbraco.MultiUrlPicker`   | Up to 10 URLs                |
| `colorPicker`       | `Umbraco.ColorPicker`      | Preset palette               |
| `sdBrandColor`      | `Umbraco.ColorPicker.EyeDropper` | Free colour, stored as hex |
| `navItemBlockList`  | `Umbraco.BlockList`        | Uses `navItemElement`        |
| `footerColumnBlockList` | `Umbraco.BlockList`    | Uses `footerColumnElement`   |

### Document Types

| Alias                  | Type        | Description                                  |
|------------------------|-------------|----------------------------------------------|
| `navItemElement`       | Element     | Navigation link (label, url, openInNewTab)   |
| `footerColumnElement`  | Element     | Footer column (heading, links)               |
| `basePage`             | Base        | Shared properties for all pages              |
| `siteRoot`             | Root page   | Global site settings, social links, nav CTA  |
| `sdBrandSettings`      | Composition | Brand colours, fonts and radius for kit roots |
| `homePage`             | Page        | Home with hero, intro, CTA; extends basePage |
| `standardPage`         | Page        | Body + sidebar layout; extends basePage      |

### Templates

| Alias          | File                            |
|----------------|---------------------------------|
| `home`         | `Views/Home.cshtml`             |
| `standardPage` | `Views/StandardPage.cshtml`     |
| `notFoundPage` | `Views/NotFoundPage.cshtml`     |

---

## Razor Views

```
Views/
  _ViewImports.cshtml          Global using directives
  Home.cshtml                  Home page template
  StandardPage.cshtml          Standard page with optional sidebar
  NotFoundPage.cshtml          404 error page
  Shared/
    _Layout.cshtml             HTML5 base layout
    _Navigation.cshtml         Header navigation partial
    _Footer.cshtml             Footer with social links and copyright
```

The layout renders these named sections:

| Section    | Required | Description                          |
|------------|----------|--------------------------------------|
| `head`     | No       | Extra `<head>` content (meta, CSS)   |
| `header`   | No       | Site header / navigation             |
| `footer`   | No       | Site footer                          |
| `scripts`  | No       | JavaScript at end of body            |

---

## CSS Design System

The stylesheet (`wwwroot/css/base-theme.css`) is organized into:

1. **CSS Custom Properties** — Colors, typography, spacing, radii, shadows, transitions, z-index
2. **CSS Reset** — `box-sizing: border-box`, margin/padding reset
3. **Accessibility** — `.sr-only`, skip link, WCAG 2.1 AA `:focus-visible` styles, reduced-motion support
4. **Typography** — Fluid headings (h1–h6), body, blockquote, code, pre
5. **Layout** — `.container`, 12-column `.grid`, flex utilities
6. **Buttons** — Primary, secondary, outline, ghost; small and large size modifiers
7. **Navigation** — Sticky header, horizontal menu, responsive hamburger toggle
8. **Hero Section** — Full-width banner with overlay and CTA
9. **Page Banner** — Section header with breadcrumb for inner pages
10. **Page Content** — Single-column and two-column with sidebar layouts
11. **Rich Text** — Styled content within `.rich-text` wrapper
12. **CTA Section** — Promotional banner block
13. **Footer** — Dark footer with social icons and legal links
14. **404 Page** — Centered not-found layout
15. **Utilities** — Text, display, spacing, color helpers
16. **Print Styles** — Clean print layout

### Breakpoints

| Name    | Min-width | Description      |
|---------|-----------|------------------|
| Mobile  | < 768px   | Base (default)   |
| Tablet  | 768px     | Two columns      |
| Desktop | 1024px    | Full layout      |
| Wide    | 1280px    | Container cap    |

### CSS Custom Property Overrides

Child themes can override any design token by redefining the custom property on `:root` after importing this stylesheet:

```css
:root {
  --color-primary:  #2563eb;
  --color-accent:   #f59e0b;
  --font-family-sans: 'Poppins', sans-serif;
}
```

---

## Kit core (Umbraco 17)

Version 2.0.0 adds the shared runtime the SplatDev kits are built on: a set of `sd-*` Lit web components, a GraphQL client, a consent store, a page layout and a brand-settings composition. The built files live in `App_Plugins/ThemesBase/dist/` (`core.js`, `lit.js` and `chunks/`), are embedded in the assembly and served from it, so nothing is copied into your site.

### Contract

This is what a kit, or your own template, can rely on.

**Module URLs.** There is no import map. An inline one is blocked by any CSP that carries a nonce, and `SplatDev.Umbraco.Plugins.Security` always sends one. Instead there are two fixed, absolute URLs, also exposed as `SdPage.CoreModuleUrl` and `SdPage.LitModuleUrl`:

| Module | URL |
| --- | --- |
| Kit core (components, `gql`, consent, …) | `/App_Plugins/ThemesBase/dist/core.js` |
| Shared Lit runtime | `/App_Plugins/ThemesBase/dist/lit.js` |

Import these **exact** strings, with no query string. A module is identified by its URL, so `core.js?v=2` is a second copy, and its `customElements.define` calls throw because every `sd-*` element is already registered.

A kit that bundles with Vite or Rollup keeps Lit and the core out of its bundle and rewrites the bare imports to those URLs:

```js
// vite.config.js (build.rollupOptions) or rollup.config.js
const LIT = "/App_Plugins/ThemesBase/dist/lit.js";
export default {
  external: ["lit", /^lit\//, "@splatdev/themes-core"],
  output: {
    paths: (id) =>
      id === "@splatdev/themes-core" ? "/App_Plugins/ThemesBase/dist/core.js"
      : id === "lit" || id.startsWith("lit/") ? LIT
      : id,
  },
};
```

Source code then imports as usual (`import { LitElement, html } from "lit"`, `import { customElement } from "lit/decorators.js"`, `import { gql, COURSES } from "@splatdev/themes-core"`), and the built file imports the absolute URLs.

`lit.js` re-exports `lit`, `lit/decorators.js` and only four directives: `class-map`, `style-map`, `if-defined` and `repeat`. Any other `lit/directives/*` import resolves to `lit.js` and fails with "does not provide an export named …". A kit that needs another directive must bundle it itself (leave that subpath out of `external`) or ask for it to be added to Base's `client/src/lit.ts`.

**Page globals.** The layout writes them on `<html>`:

- `lang` and `data-sd-culture`: the culture of the request (for example `en-US` or `pt-BR`). They are always the same value and never empty.
- `data-sd-graphql`: the GraphQL endpoint, taken from `SplatDev:GraphQL:Path` (default `/graphql`).

`readConfig()` reads these, and `gql()` sends the culture with every query unless you pass one.

**Components and slots.**

| Element | Slots | Notes |
| --- | --- | --- |
| `sd-nav` | `logo`, `links`, `cta` | Sticky header with a menu button on small screens. |
| `sd-footer` | `logo`, default, `social`, `nav`, `legal` | |
| `sd-section` | `eyebrow`, `title`, `lead`, default, `actions`, `media`, `items` | You supply the heading yourself, at the level the page needs: `<h2 slot="title">…</h2>`. The section does not wrap the title in a heading. `media` (an image or video) sits beside the head and body in two columns on wide screens and stacks below them on narrow ones. `items` is a responsive grid (columns at least 16rem wide) under them, for cards. Each wrapper is hidden while its slot is empty. |
| `sd-button` | default | `variant`, `size`, `href` (renders a link), `disabled`, `full-width`. |
| `sd-marquee` | default | See the note on clones below. |
| `sd-before-after` | `before`, `after` | |
| `sd-faq` / `sd-faq-item` | item: `question`, default (the answer) | Put **plain text** in `slot="question"`, not a heading: the question sits inside a `<button>`, and the item supplies the heading role itself (`heading-level`, default 3). `single` on `sd-faq` keeps one item open at a time. |
| `sd-store-badges` | none | `ios-href`, `android-href` and their labels. A badge is drawn only for an href that is set and is not a `javascript:`, `data:` or `vbscript:` URL. |
| `sd-consent-banner` | default (the message) | `accept-label`, `reject-label`, `banner-label`. |

**Events.**

- `sd-faq-toggle` fires from an `sd-faq-item` on every change to `open`, including one made from script, not only on a click. `detail` is `{ open }`; it bubbles and crosses shadow roots.
- `sd-consent-change` fires on `window` whenever consent is written or reset. `detail` is `{ analytics, marketing }`.

**Tokens.** The components read only these custom properties, and every use carries a fallback, so a site restyles every kit by setting them on `:root`. The table gives the usual fallback; a few components use a different one where it suits them (the consent banner's links fall back to `#93c5fd` on its dark background, and some text falls back to `inherit` for the font tokens):

| Token | Fallback |
| --- | --- |
| `--sd-color-primary` | `#2563eb` |
| `--sd-color-accent` | `--sd-color-primary`, then `#2563eb` |
| `--sd-color-ink` | `#1a1a1a` |
| `--sd-color-surface` | `#ffffff` |
| `--sd-color-muted` | `#6b7280` |
| `--sd-font-display` | `--sd-font-body`, then `system-ui, sans-serif` |
| `--sd-font-body` | `system-ui, -apple-system, "Segoe UI", sans-serif` |
| `--sd-radius` | `0.5rem` |
| `--sd-space-1` … `--sd-space-8` | `0.25rem`, `0.5rem`, `0.75rem`, `1rem`, `1.5rem`, `2rem`, `3rem`, `4rem` |

**Consent.** The choice is stored in `localStorage` under `sd-consent` as `{"v":1,"analytics":bool,"marketing":bool,"at":"<ISO time>"}`. A missing, malformed or unknown-version value counts as no choice, and the banner shows.

- `hasConsent("analytics")` and `hasConsent("marketing")` tell a script whether it may run; with no choice stored both are false.
- `readConsent()` returns the stored record or `null`.
- `writeConsent({ analytics, marketing })` stores a choice and fires `sd-consent-change`.
- `resetConsent()` forgets the choice, fires `sd-consent-change` with both false and shows the banner again. Use it for a "Change cookie preferences" link. It is a module export, not a global, so wire it up from a module rather than an `onclick` attribute (which a CSP with a nonce blocks). Under such a CSP, put the code below in a `.js` file of your own, or give the inline script the site's nonce:

```html
<a href="#" id="cookie-preferences">Change cookie preferences</a>
<script type="module">
  import { resetConsent } from "/App_Plugins/ThemesBase/dist/core.js";
  document.getElementById("cookie-preferences")
    .addEventListener("click", (e) => { e.preventDefault(); resetConsent(); });
</script>
```

**GraphQL.** `gql(query, variables)` posts to the page's endpoint, caches identical requests for the page's lifetime (`clearGqlCache()` empties it) and rejects with a `GqlError` carrying `status` and `code`. `GqlController` loads data for a Lit host and exposes `status` (`idle`, `loading`, `done`, `error`); it never touches the host's children, so server-rendered markup stays as the fallback when a request fails. Query constants such as `COURSES` match the schema of `SplatDev.Umbraco.Headless.GraphQL`.

### The layout

`/Views/SdKit/_SdLayout.cshtml` is compiled into this assembly. A kit template uses it with:

```cshtml
@{ Layout = "/Views/SdKit/_SdLayout.cshtml"; }
```

It writes the `<html>` globals, `<script type="module" src="/App_Plugins/ThemesBase/dist/core.js">`, the `head` section and then the brand `<style>`, followed by a default `sd-nav` and `sd-footer` built from the root's `siteRoot` fields and its visible children, and an `sd-consent-banner`. Every read of the root checks the property exists first, so a root without `siteRoot` or `sdBrandSettings` still renders.

| Section | Required | Description |
| --- | --- | --- |
| `head` | No | Extra `<head>` content, such as the kit stylesheet, web fonts and meta tags. Rendered before the brand `<style>`. |
| `header` | No | Replaces the default `sd-nav`. |
| `footer` | No | Replaces the default `sd-footer`. |
| `consent` | No | Replaces the default `sd-consent-banner`, whose text is English. Render a localised banner here, or define the section empty to leave the banner out. |
| `scripts` | No | Script at the end of `<body>`. |

**Kit token defaults go on `:where(:root)`.** The brand `<style>` comes after the `head` section and sets the tokens on `:root`. A kit that declares its own defaults as `:where(:root) { --sd-color-primary: … }` gives them zero specificity, so the values an editor sets in `sdBrandSettings` always win, and the kit's defaults apply wherever the editor left a field empty. A kit default written on plain `:root` in a stylesheet loaded after the layout's would override the editor instead. For the same reason a kit must not set `--sd-*` on `:host` or anywhere else inside a shadow root: a value set there shadows the inherited brand value whatever the order.

**Header call to action.** The default `sd-nav` shows the root's `headerCta` link, labelled with the link's title, or else with the name of the page it points at. When neither exists the CTA is left out; the layout supplies no text of its own.

### `sdBrandSettings`

A composition that kits add, together with `siteRoot`, to their root type. The layout turns its values into `--sd-*` tokens:

| Property | Data type | Token |
| --- | --- | --- |
| `brandPrimary` | `sdBrandColor` | `--sd-color-primary` |
| `brandAccent` | `sdBrandColor` | `--sd-color-accent` |
| `brandInk` | `sdBrandColor` | `--sd-color-ink` |
| `brandSurface` | `sdBrandColor` | `--sd-color-surface` |
| `fontDisplay` | `textStringShort` | `--sd-font-display` (with a `serif` fallback) |
| `fontBody` | `textStringShort` | `--sd-font-body` (with a `sans-serif` fallback) |
| `radius` | `textStringShort` | `--sd-radius` |

The four colours use `sdBrandColor`, an eye-dropper picker that stores a plain hex value, so any brand colour can be entered rather than one from a fixed palette.

Every value is validated before it is written into the page: colours must be 3- or 6-digit hex, font names may contain only letters, digits, spaces and hyphens (up to 48 characters), and the radius must be a number of `px` or `rem` with up to two whole digits and three decimals (`8px`, `0.5rem`, `1.125rem`). A value that fails is dropped, and the component fallback applies instead.

### Kit installer

The SplatDev startup kits (Corporate, Clinic, SaaS) install their schema through `KitInstaller`, which this package registers in DI. A kit calls it from its own `UmbracoApplicationStartedNotification` handler:

```csharp
var result = await kitInstaller.InstallAsync(new KitInstallOptions(
    KitName: "corporate",
    ResourceAssembly: typeof(CorporateKit).Assembly,
    SchemaResource: "SplatDev.Umbraco.Themes.Corporate.Config.umbraco.yml",
    SampleContentResource: "SplatDev.Umbraco.Themes.Corporate.Config.sample-content.yml",
    InstallSampleContent: true,
    SchemaVersion: "2.0.0",
    SampleRootTypeAlias: "corpRoot"), cancellationToken);
```

It installs, in this order: languages, data types, document types, templates, the template links on each document type, Block List element types, dictionary items, and then the sample content if it was asked for and everything before it succeeded. A property can name any of Base's data types by alias (`textString`, `textStringShort`, `sdBrandColor`, …) without redefining it.

- **One kit per site.** The first kit to start installing writes its name to `config/themes/kit.lock`, before it creates anything, and keeps it even if its install fails, so no other kit is installed over a half-installed one. Any other kit is refused: it installs nothing, returns `RefusedOtherKit` and logs one error naming both kits. The same kit goes ahead, whether retrying a failed install or installing a newer version.
- **Languages.** Languages the kit lists that the site lacks are added. The site's existing default language is never changed, and existing languages are never updated or removed.
- **Versioned guard.** A successful install writes `config/themes/<kit>/kit-<SchemaVersion>.done`, so each version installs once, and a new version installs over an older one.
- **Sample content is created in one go, once.** The whole sample is created inside one database scope, so a failure part-way rolls back every page it had created. If the database was locked by something else starting at the same time (SQLite's "database is locked"), the step waits 1, 2 and then 4 seconds and tries again. Once the sample has been created, or has failed for any other reason, the installer writes `config/themes/<kit>/content.attempted` and never creates the sample again, whatever the schema version. A lock that outlasts the retries writes nothing, so the next start tries again. An older `content-<version>.attempted` file counts too. The sample is also skipped, and the file written, when the site already has a root page of the kit's type (`SampleRootTypeAlias`), so a kit upgrade never adds a second sample site.
- **Removing a kit.** `kit.lock` stays after you uninstall a kit's package, and it would refuse any other kit. Delete `config/themes/kit.lock` when you remove a kit.
- **Never throws.** A failure is logged and returned as `Failed`; no guard is written, so the next start tries again. The site keeps running either way.

### Notes

- **Fonts are emitted by name only.** The layout writes the font name into the token; it does not load the font. Load any web font yourself, through the `head` section.
- **Content Security Policy.** The brand `<style>` is inline and carries no nonce, so a site with a strict CSP must allow inline styles (`style-src 'unsafe-inline'`, or a hash). `sd-marquee` (its animation speed) and `sd-before-after` (the slider position) also set inline `style=` attributes, which a hash cannot cover, so those two need `style-src 'unsafe-inline'` as well. Scripts need nothing extra: the layout loads only a same-origin module file, which `script-src 'self'` covers.
- **Caching.** `core.js` and `lit.js` keep the same URL across versions, so they are served with `Cache-Control: no-cache` and the browser revalidates them on every load; an upgrade is picked up at once. The files under `chunks/` keep the default caching, since their names carry a content hash.
- **Marquee clones.** `sd-marquee` repeats its items by cloning them into its own light DOM with `slot="copy"`, `aria-hidden`, `inert` and `data-sd-clone`. A selector such as `sd-marquee > *` therefore matches the clones too; add `:not([data-sd-clone])` where that matters.
- **Upgrading from 1.x.** The schema is installed from two files, each under its own guard in `config/themes/base/`. `umbraco.yml` (the data types, document types and templates 1.x already had) keeps its `umbraco.yml.done` guard, so a site upgraded from 1.x skips it, and its templates are never overwritten. `brand.yml` (`sdBrandColor` and `sdBrandSettings`) is guarded by `brand-2.1.0.done`, which no 1.x site has, so it installs on the first start after the upgrade. Nothing needs deleting.

---

## Extending This Theme

Other UmbracoCms themes depend on this package and override or extend:

- Document types (add compositions or new document types)
- Templates (replace or add new `.cshtml` views)
- CSS (override custom properties or add new components)
- YAML schema (add new data types, document types, or templates)

---

## Changelog

### 2.1.0 — 2026-12-13

Sites upgraded from 1.x now get the brand settings automatically. `sdBrandColor` and `sdBrandSettings` have moved into their own file with its own install guard, so they install on the first start after the upgrade; there is no longer any need to delete `umbraco.yml.done` by hand. The rest of the schema is still skipped on upgraded sites, and your templates are never overwritten.

Adds `KitInstaller`, the shared installer the SplatDev startup kits use. It installs a kit's languages, types, templates, dictionary and optional sample content in a fixed order, adds missing languages without changing your default language, and allows only one kit per site: a second kit is refused with an error in the log and installs nothing, even when the first kit's install failed. A failed install is logged and retried on the next start instead of stopping the site. See "Kit installer" above.

The sample content is created all at once or not at all. It runs in one database scope, so a failure part-way leaves no half-built sample behind, and a "database is locked" error from another plugin starting at the same moment is retried three times before giving up until the next start. Once created it is never created again, even after a kit release that changes its schema version, and it is skipped on a site that already has the kit's home page.

The kit layout's navigation and footer now leave out pages that have no template. A kit can keep data items such as testimonials directly under the site root, and they no longer appear as menu links that lead nowhere.

The header call to action and the social links now render on Umbraco 17. The `urlPicker` and `multiUrlPicker` data types were created with the setting `maxNumberOfItems`, which Umbraco 17 does not read, so they had no item limit; a picker without a limit returns a list, and the layout, which expected a single link, showed nothing. New installs now use `maxNumber`, and the layout reads either shape. An existing site keeps its data types as they are: to restore the one-link limit there, set Maximum number of items to 1 on the URL Picker data type in the backoffice.

### 2.0.0 — 2026-12-11

This release targets Umbraco 17 (net10.0) only. Umbraco 13 sites should stay on 1.x.

It adds the kit core described under "Kit core (Umbraco 17)" above. This is a set of `sd-*` web components built on Lit:
- navigation, footer and cookie consent banner
- button, section, marquee and before/after slider
- FAQ accordion and app store badges

The components are served from the package together with a single shared copy of Lit. They read their colours, fonts, spacing and corner radius from `--sd-*` CSS custom properties, and each has a built-in default.

It also adds a small GraphQL client for the kit API. Its loader keeps the server-rendered content on the page when a request fails.

Cookie consent is stored in the browser. Scripts can check it with `hasConsent`, and a "change cookie preferences" link can call `resetConsent` to ask again.

A new page layout, `/Views/SdKit/_SdLayout.cshtml`, gives kit templates the page shell. It sets the page culture and GraphQL endpoint on `<html>`, writes the brand styles and loads the components. By default it draws a navigation bar and footer from the site root's settings and shows the consent banner.

A new `sdBrandSettings` composition lets editors set the brand colours with an eye-dropper picker, plus the display and body fonts and the corner radius. The layout validates every value and leaves out anything invalid. Sites upgrading from 1.x don't get this composition automatically; see the upgrade note above.

### 1.1.1 — 2026-12-06

Requires Yaml2Schema 1.2.2, which stops this theme from adding a second copy of a property when another installed theme has already created the same document type. Before, installing two themes that share a type (Contact Page, for example) could leave the site unable to build its models.

It also fixes this theme failing to install at all alongside Blog, Conference, Hotel or Portfolio, retrying and failing on every startup. Their page types compose Base Page and already define their own `title` or `heroImage`, so Base Page is now installed without those two; the Home and Standard Page templates then show the page name and no hero image, as they already do when those fields are empty.

### 1.1.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 1.0.8 — 2026-10-28

Documentation only: the README now carries a bug-report link. No code changes.

### 1.0.7 — 2026-08-26

The Marketplace listing declared the category "Website Themes", which is not in the Marketplace's taxonomy, so the whole listing failed validation and the theme showed only its bare NuGet metadata. It is now "Themes & Starter Kits", and the listing carries its screenshots.

### 1.0.6 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.0.5 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.0.3 — 2026-08-22
- This package's README now reaches NuGet. The publish workflow discovered packages by a list of name patterns, and this one matched none of them, so it was never built or pushed by CI — the version on NuGet was placed there by hand before the README was wired up, and no release could refresh it. Discovery is now by prefix, so the package ships whenever the repo is tagged.

## License

MIT — Copyright © 2026 SplatDev

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
