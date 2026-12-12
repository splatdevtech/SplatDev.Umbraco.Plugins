# Themes.Base 2.0: Lit core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `Themes.Base` and the eight existing themes to Umbraco 17 only. Give Base the shared Lit core (`sd-*` components, design tokens, GraphQL client) and a kit page shell that the Corporate, Clinic and SaaS kits (plans 3–5) build on.

**Architecture:**
- **Client bundle.** A Vite library build in `SplatDev.Umbraco.Themes.Base/client` emits two entry modules, `lit.js` (one shared Lit runtime) and `core.js` (components, tokens, GraphQL client), into `App_Plugins/ThemesBase/dist/`. They are embedded in the assembly and served by composing a file provider.
- **Page shell.** A Razor layout compiled into Base's assembly at `/Views/SdKit/_SdLayout.cshtml` emits brand tokens, the core module script (no import map, per R8), the GraphQL endpoint and culture, the nav and the footer.
- **Kits.** Kits mark `lit` and `@splatdev/themes-core` as external, and put editor content into component slots.

**Tech Stack:** .NET 10, Umbraco 17.8.2, Razor SDK, Lit 3, TypeScript 5, Vite 6, Vitest 4 + jsdom, xUnit.

**Spec:** `docs/superpowers/specs/2026-12-10-umbraco-startup-kits-design.md` (see "Shared front-end core" and "Calls made"). The GraphQL contract is the shipped `SplatDev.Umbraco.Headless.GraphQL` 1.0.0 README.

## Global Constraints

- **Targets.** `net10.0` / Umbraco `17.8.2` only, for Base, all eight existing themes and `SplatDev.Umbraco.Themes.Tests`. No `net8.0` and no `#if NET8`.
- **Prefixes.** Core components use the `sd-` prefix. Kits use `corp-`, `clinic-` and `saas-`.
- **Lit core.** Every section is a Lit component. Content lives in light-DOM children assigned to named slots, so crawlers and no-JS visitors read it. Components own layout, styling (shadow DOM) and behaviour.
- **Fallback rule.** On a GraphQL error a component keeps its server-rendered children and logs. It never swaps them for an empty state.
- **No brand content.** Derma Inova's brand, copy, photos and Portuguese text must not appear anywhere: no "Derma Inova", "Sorocaba", "Agendar", "Antes" or "Depois", and no other Derma strings. Default UI labels are English and every one can be overridden by an attribute.
- **Dependencies.** Base depends on `SplatDev.Umbraco.Plugins.Yaml2Schema` only. It must not reference `SplatDev.Umbraco.Headless.GraphQL`.
- **Static assets.** They ship as embedded `App_Plugins/**`. Compose the file provider with `env.WebRootFileProvider`; never assign it.
- **Built output.** The built JS is committed. The `.csproj` does not run npm.
- **Packaging.**
  - Every project stays in `SplatDev.Core.sln`.
  - Each README has `## Changelog` directly above `## License`, with one `### <version> — 2026-12-11` block per bump.
  - README Compatibility tables are 3 columns with the package version last, or absent.

## Contract for plans 3–5 (fixed here)

- **Module URLs (ruling R8: no import map).** An inline import map is blocked by any nonce-based CSP, so there is none.
  - The layout loads `<script type="module" src="/App_Plugins/ThemesBase/dist/core.js">` (`SdPage.CoreModuleUrl`), with no `?v=`. Lit is `/App_Plugins/ThemesBase/dist/lit.js` (`SdPage.LitModuleUrl`).
  - Kits import those exact strings; any other spelling, a query string included, is a second module instance whose `customElements.define` throws.
  - Kit build recipe: Rollup `external: ['lit', /^lit\//, '@splatdev/themes-core']` plus `output.paths` mapping `lit` and every `lit/...` subpath to `/App_Plugins/ThemesBase/dist/lit.js` and `@splatdev/themes-core` to `/App_Plugins/ThemesBase/dist/core.js`.
  - `lit.js` re-exports only `lit`, `lit/decorators.js` and the class-map, style-map, if-defined and repeat directives; any other `lit/directives/*` import fails with "does not provide an export", so a kit must bundle it itself or have it added to Base's `lit.ts`.
  - Cache busting is `Cache-Control: no-cache` on `core.js` and `lit.js`; hashed `chunks/*` keep default caching.
- **Page globals** on `<html>`: `lang` and `data-sd-culture` (the culture Umbraco resolved for the request, e.g. `pt-BR`) and `data-sd-graphql` (the endpoint path).
- **Slot names:** `eyebrow`, `title`, `lead`, default (body), `media`, `actions`, `items`.
- **Tokens.**
  - Colours: `--sd-color-primary`, `--sd-color-accent`, `--sd-color-ink`, `--sd-color-surface`, `--sd-color-muted`.
  - Fonts and radius: `--sd-font-display`, `--sd-font-body`, `--sd-radius`.
  - Spacing: `--sd-space-1` … `--sd-space-8`.
  - Kits set the defaults; the site's `sdBrandSettings` values override them (ruling R14). Kits declare their defaults on `:where(:root)`, which has zero specificity, and the layout emits the brand `<style>` after the `head` section, so the editor's values always win. Kits must not set `--sd-*` on `:host` or inside shadow roots, which would shadow the inherited brand values regardless of order.
- **Kit layout:** `Layout = "/Views/SdKit/_SdLayout.cshtml";` with optional sections `head` (rendered before the brand `<style>`), `header` (replaces the default `sd-nav`), `footer` (replaces the default `sd-footer`), `consent` (replaces the default English `sd-consent-banner`; an empty section omits it; ruling R15) and `scripts`.
- **Header CTA (ruling R15):** the default `sd-nav` labels `headerCta` with the link's title, else the linked page's name; with neither, no CTA renders. The layout has no fallback text of its own.
- **Consent.**
  - Storage key `sd-consent` holds `{"v":1,"analytics":bool,"marketing":bool,"at":"<ISO>"}`.
  - On change the banner dispatches the window event `sd-consent-change` with `detail: {analytics, marketing}`.
  - `hasConsent(category: 'analytics' | 'marketing'): boolean` is exported from core.

## Review Focus

1. **The GraphQL package isn't installed, or the endpoint returns 404 or 500.** Every dynamic component keeps showing its server-rendered items, and nothing renders "no items". Covered by the `GqlController` tests in Task 3 and the live check in Task 7.
2. **JavaScript is off, or a crawler fetches the page.** All slotted text appears in the raw HTML. Covered by a curl assertion in Task 7.
3. **The page culture differs from the default, or is in an unusual case.** `data-sd-culture` holds exactly the culture Umbraco resolved, and queries send it unchanged. Covered by a layout test in Task 6 and a live `pt-BR` page in Task 7.
4. **The visitor declines consent.** `hasConsent('analytics')` is false after a reload, and the banner stays hidden. Covered by the consent tests in Task 4.
5. **`prefers-reduced-motion: reduce`.** `sd-marquee` does not animate, and `sd-section` reveal shows its content immediately. Covered by Task 4 tests.

---

### Task 1: Retarget Base, the eight themes and Themes.Tests to net10.0

**Files:**
- Modify: `SplatDev.Umbraco.Themes.{Base,Blog,Commerce,Conference,Corporate,Forum,Hotel,Landing,Portfolio}/*.csproj`, each folder's `README.md`, and `SplatDev.Umbraco.Themes.Tests/SplatDev.Umbraco.Themes.Tests.csproj`.

**Interfaces:** Produces net10.0-only projects at `<Version>2.0.0</Version>` for all nine themes.

- [ ] **Step 1: Retarget every project file.**
  - In each of the nine theme `.csproj` files, replace `<TargetFrameworks>net8.0;net10.0</TargetFrameworks>` with `<TargetFramework>net10.0</TargetFramework>`.
  - Delete the `net8.0` conditional `ItemGroup` and drop the condition from the `net10.0` one.
  - Set `<Version>2.0.0</Version>`.
  - Set `SplatDev.Umbraco.Themes.Tests` to `<TargetFramework>net10.0</TargetFramework>`.
  - Ruling: Corporate goes to 2.0.0 here, because its net8 build would break otherwise. No `v*` tag may be pushed until plan 3 ships the redesigned Corporate 2.0.0. Superseded by ruling R11: Corporate ships as `2.0.0-preview.1` instead, which cannot collide with plan 3's 2.0.0, so no tag freeze is needed.
- [ ] **Step 2: Update each README.**
  - Remove every Umbraco 13 / `net8.0` statement. Conference and Hotel have a `NuGet target | Umbraco version` table: make it one row, `` `net10.0` `` / `17.8.2`.
  - Add `### 2.0.0 — 2026-12-11` under `## Changelog` (create the section above `## License` if it is missing) with one sentence: "Targets Umbraco 17 (net10.0) only; Umbraco 13 sites stay on 1.x."
  - Base's line also says "Adds the `sd-*` Lit core and the kit layout (see below)". Task 7 extends it.
- [ ] **Step 3: Build each project.**
  - Run `dotnet build SplatDev.Umbraco.Themes.<Name>/SplatDev.Umbraco.Themes.<Name>.csproj -c Release` for all nine.
  - Expected: all succeed with no new warnings.
- [ ] **Step 4: Run the theme tests.**
  - Run `dotnet test SplatDev.Umbraco.Themes.Tests -c Release --filter "Category!=Integration&Category!=InDevelopment"`.
  - Expected: PASS.
  - Also run it unfiltered once and record the `InDevelopment` results in the report. Their failures are informational and do not block.
- [ ] **Step 5: Run the repo guards.**
  - `python3 tools/sync-readme-versions.py --check` exits 0.
  - `bash tools/check-solution-membership.sh` exits 0.
  - `BASE_REF=master bash tools/check-version-bumps.sh` exits 0.
- [ ] **Step 6: Commit** `feat(themes)!: Umbraco 17 only — Base and all themes target net10.0 (2.0.0)`.

### Task 2: Client scaffold, shared Lit runtime and embedded serving

**Files:**
- Create in `SplatDev.Umbraco.Themes.Base/client/`: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `src/lit.ts`, `src/core.ts` and `src/__tests__/bundle.test.ts`.
- Create `SplatDev.Umbraco.Themes.Base/Composers/ThemesBaseAssetsComposer.cs`.
- Modify `SplatDev.Umbraco.Themes.Base/SplatDev.Umbraco.Themes.Base.csproj`.
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/BaseAssetsTests.cs`.

**Interfaces:** Produces `App_Plugins/ThemesBase/dist/lit.js` and `App_Plugins/ThemesBase/dist/core.js`, embedded and served at those URL paths. `core.ts` is the single export barrel that later tasks add to.

- [ ] **Step 1: Write the failing tests.**
  - `bundle.test.ts` imports `../lit` and asserts that `LitElement`, `html`, `css`, `unsafeCSS`, `customElement`, `property`, `state`, `classMap`, `styleMap`, `ifDefined` and `repeat` are all defined.
  - `BaseAssetsTests.EmbeddedCoreAndLitBundles_ArePresent` asserts that the Base assembly's manifest resource names contain an entry ending in `App_Plugins.ThemesBase.dist.core.js` and one ending in `lit.js`.
  - `BaseAssetsTests.FileProvider_ServesCoreJs` asserts that `ThemesBaseAssets.CreateFileProvider()!.GetFileInfo("/App_Plugins/ThemesBase/dist/core.js").Exists`.
- [ ] **Step 2: Run them and confirm they fail.** `npx vitest run` fails with "Cannot find module", and `dotnet test --filter BaseAssetsTests` fails.
- [ ] **Step 3: Scaffold the client.**
  - Copy PdfCurator's dependency versions: `lit ^3.3.3`, `vite ^6.4.5`, `vitest ^4.1.10`, `jsdom ^30.0.1`, `typescript ^5.5.0`. There is no `@umbraco-cms/backoffice`; this is a front-end package.
  - `tsconfig` sets `experimentalDecorators: true` and `useDefineForClassFields: false`. Without these, `@property` fields silently stop updating.
  - `src/lit.ts` re-exports with `export *` from `lit`, `lit/decorators.js`, `lit/directives/class-map.js`, `style-map.js`, `if-defined.js` and `repeat.js`.
  - `src/core.ts` starts empty, with `export {}`.
- [ ] **Step 4: Configure the build.**
  - Vite library mode with `entry: { lit: 'src/lit.ts', core: 'src/core.ts' }`, `formats: ['es']` and `fileName: (_, name) => \`${name}.js\``.
  - `rollupOptions.output.chunkFileNames: 'chunks/[name]-[hash].js'`. Lit becomes a shared chunk, so both entries use one runtime.
  - `outDir: '../App_Plugins/ThemesBase/dist'`, `emptyOutDir: true` and `base: '/App_Plugins/ThemesBase/dist/'`.
- [ ] **Step 5: Embed and serve the bundle.**
  - In the `.csproj`, add `<GenerateEmbeddedFilesManifest>true</GenerateEmbeddedFilesManifest>`, `<EmbeddedResource Include="App_Plugins\**\*" />` and `Microsoft.Extensions.FileProviders.Embedded` `10.0.12`, as `SplatDev.Umbraco.Plugins.CacheManager.csproj` does.
  - `ThemesBaseAssetsComposer : IComposer` composes `ThemesBaseAssets.CreateFileProvider()` into `StaticFileOptions`. Copy `EmbeddedAppPluginsComposer`'s compose-never-assign block and its manifest/plain-provider fallback.
  - Leave out the `IPackageManifestReader`. There is no backoffice extension.
  - `ThemesBaseAssets` is `public static`, so the tests can call it.
- [ ] **Step 6: Build and run the tests.**
  - `cd client && npm install --include=dev && npx vite build && npx vitest run` passes.
  - `dotnet test SplatDev.Umbraco.Themes.Tests --filter BaseAssetsTests` passes.
- [ ] **Step 7: Commit** the client sources, `package-lock.json`, the built `App_Plugins/ThemesBase/dist/**`, the composer, the `.csproj` and the test, as `feat(themes-base): Lit client scaffold, shared runtime, embedded serving`. Don't commit `node_modules`.

### Task 3: Tokens, GraphQL client and the fallback controller

**Files:**
- Create in `client/src/`: `tokens.ts`, `gql/client.ts`, `gql/queries.ts`, `gql/types.ts`, `gql/controller.ts`, `__tests__/gql.test.ts` and `__tests__/controller.test.ts`.
- Modify: `src/core.ts`, which re-exports all of them.

**Interfaces:**
- `tokens.ts` exports `sdBaseStyles: CSSResult`. It is a `css` block using only `var(--sd-*, <fallback>)`, with no interpolated plain strings, and every component includes it.
- `gql/client.ts`:
  - `interface GqlConfig { endpoint: string; culture: string }`
  - `readConfig(root: HTMLElement = document.documentElement): GqlConfig` reads `data-sd-graphql` (default `/graphql`) and `data-sd-culture` (default: `lang`, then `''`).
  - `class GqlError extends Error { code?: string; status?: number }`
  - `gql<T>(query: string, variables?: Record<string, unknown>, opts?: { config?: GqlConfig; signal?: AbortSignal; fetchImpl?: typeof fetch }): Promise<T>`
- `gql/queries.ts` exports one query string per shipped field: `COURSES`, `CASE_STUDIES`, `ARTICLES`, `PRICING_PLANS`, `TESTIMONIALS`, `CHANGELOG` and `APP_CONFIG`.
  - Arguments are exactly as shipped: `courses(category, first, skip, culture)`, `caseStudies(industry, first, skip, culture)`, `articles(first, skip, culture)`, `pricingPlans(culture)`, `testimonials(kind, first, skip, culture)`, `changelog(first, skip, culture)` and `appConfig(culture)`.
  - Each selects every field of the shipped model.
- `gql/types.ts` declares TS interfaces `SplatKitCourse`, `SplatKitCaseStudy`, `SplatKitArticle`, `SplatKitPricingPlan`, `SplatKitTestimonial`, `SplatKitChangelogEntry` and `SplatKitAppConfig`.
  - They mirror the C# records in `SplatDev.Umbraco.Headless.GraphQL/Kit/Models`, in camelCase.
  - `key` is a `string`, dates are ISO `string | null`, and decimals are `number | null`.
- `gql/controller.ts`: `class GqlController<T> implements ReactiveController`.
  - Constructor: `(host: ReactiveControllerHost & HTMLElement, run: (cfg: GqlConfig, signal: AbortSignal) => Promise<T>)`.
  - Members: `status: 'idle' | 'loading' | 'done' | 'error'`, `value?: T`, `error?: unknown` and `refresh(): Promise<void>`.

- [ ] **Step 1: Write the failing tests in `gql.test.ts`.**
  - `posts JSON with the culture variable` uses a stub fetch to assert method `POST`, URL `endpoint`, and a body with `query` and `variables.culture === 'pt-BR'`.
  - `throws GqlError carrying the first error's extensions.code` uses a stub returning `{errors:[{message:'x', extensions:{code:'UNKNOWN_CULTURE'}}]}`, and expects `code === 'UNKNOWN_CULTURE'`.
  - `throws GqlError with status on non-2xx` uses a 404 and expects `status === 404`.
  - `caches identical query+variables+culture` makes two calls and expects one fetch.
  - `does not cache errors` makes two failing calls and expects two fetches.
  - `readConfig reads data attributes verbatim` uses `<html data-sd-culture="pt-BR" data-sd-graphql="/api/gql">`.
- [ ] **Step 2: Write the failing tests in `controller.test.ts`** with a jsdom host element that holds a server-rendered child.
  - On success the status is `done` and `value` is set.
  - On a rejected run the status is `error`, the host's light-DOM children are unchanged (`host.children.length` is the same and its text is the same), and `console.warn` is called once.
- [ ] **Step 3: Run them and confirm they fail.**
- [ ] **Step 4: Implement them.**
  - `gql` merges `config.culture` into `variables.culture` unless the caller set it.
  - The cache is a module-level `Map<string, Promise<unknown>>` keyed by `endpoint|culture|query|JSON(variables)`. An entry is deleted when its promise rejects.
  - `GqlController.hostConnected` calls `refresh()`. `hostDisconnected` aborts the run.
  - `GqlController` never touches the host's children; the host decides what to render from `status`.
- [ ] **Step 5: Run `npx vitest run`, then `npx vite build`.** Both pass.
- [ ] **Step 6: Commit** the sources and the rebuilt `dist` as `feat(themes-base): tokens, GraphQL client and fallback controller`.

### Task 4: Port the seven Derma components as brand-neutral `sd-*` components

**Files:**
- Create in `client/src/components/`: `sd-nav.ts`, `sd-footer.ts`, `sd-consent-banner.ts`, `sd-button.ts`, `sd-section.ts`, `sd-marquee.ts` and `sd-before-after.ts`. Create `client/src/consent.ts` and `client/src/__tests__/components.test.ts`.
- Modify: `src/core.ts`.
- Reference only: `splatdevtech/derma-inova-web` `ClientApp/src/components/di-*.ts` (private repo; clone with `gh repo clone`). Do not port `utils/analytics.ts` or `tracking-events.ts`.

**Interfaces:** each component is a `@customElement` that includes `sdBaseStyles`.

| Tag | Attributes | Slots | Notes |
| --- | --- | --- | --- |
| `sd-nav` | `scroll-threshold` (50), `menu-label` ("Menu") | `logo`, `links`, `cta` | It is sticky. Past the threshold it gets the `scrolled` attribute. The mobile toggle is a `<button>` with `aria-expanded`, and Escape closes it. |
| `sd-footer` | none | `logo`, `social`, `nav`, `legal`, default | No default text at all. |
| `sd-consent-banner` | `accept-label` ("Accept all"), `reject-label` ("Essential only") | default (the message and policy link) | Hidden when `sd-consent` is already stored. Writes the stored record and dispatches `sd-consent-change`. |
| `sd-button` | `variant` (primary/secondary/outline/ghost), `size` (sm/md/lg), `href`, `disabled`, `full-width` | default | Renders an `<a>` when `href` is set and a `<button>` otherwise. |
| `sd-section` | `tone` (default/muted/inverse/brand), `reveal`, `full-width` | `eyebrow`, `title`, `lead`, default, `actions` | The reveal uses IntersectionObserver and does nothing under reduced motion. |
| `sd-marquee` | `speed` (30), `paused` | default | Paused under reduced motion. |
| `sd-before-after` | `position` (50), `before-label` ("Before"), `after-label` ("After") | `before`, `after` (images) | Controlled by a range `<input>` with an accessible label. |

`consent.ts` exports `hasConsent(category: 'analytics' | 'marketing'): boolean` and `readConsent(): {v: 1; analytics: boolean; marketing: boolean; at: string} | null`.

- [ ] **Step 1: Write the failing tests in `components.test.ts`.**
  - `every sd tag is defined after importing core` loops over all seven tags and asserts `customElements.get(tag)`. This catches a module that throws while it evaluates.
  - `sd-button renders <a> with href, <button> without`.
  - `sd-nav toggles aria-expanded and closes on Escape`.
  - `consent: accept stores analytics=true and fires sd-consent-change`.
  - `consent: reject stores analytics=false, banner hidden after re-create, hasConsent('analytics') === false`.
  - `sd-marquee is paused when matchMedia('(prefers-reduced-motion: reduce)') matches`. Stub `matchMedia`.
  - `sd-section reveal shows content immediately under reduced motion`.
  - `sd-before-after range input updates position and has an accessible name`.
  - `no Derma strings`: read `../../../App_Plugins/ThemesBase/dist/**/*.js` and assert that none matches `/Derma|Sorocaba|Agendar|Antes|Depois/`. This test runs after the build.
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Implement the components** from the table. Port the Derma markup and CSS, swapping Derma colours and fonts for `--sd-*` tokens. Any value interpolated into `css` goes through `unsafeCSS`.
- [ ] **Step 4: Run `npx vite build && npx vitest run`.** All tests pass.
- [ ] **Step 5: Commit** as `feat(themes-base): sd-nav, footer, consent, button, section, marquee, before-after`.

### Task 5: `sd-faq` and `sd-store-badges`

**Files:**
- Create: `client/src/components/sd-faq.ts`, `client/src/components/sd-store-badges.ts` and `client/src/__tests__/faq-badges.test.ts`.
- Modify: `src/core.ts`.

**Interfaces:**
- `sd-faq` (attribute `single`, which allows one open item at a time) contains `sd-faq-item` children. Each `sd-faq-item` has a `question` slot and a default slot for the answer, and an `open` attribute.
  - The header is a `<button>` with `aria-expanded` and `aria-controls`.
  - The answer is in the light DOM, so it is in the HTML whether open or closed.
- `sd-store-badges` has attributes `ios-href`, `android-href`, `ios-label` ("Download on the App Store") and `android-label` ("Get it on Google Play").
  - Each badge is a link styled with tokens and a neutral inline platform glyph. No Apple or Google badge artwork is bundled.
  - A badge whose href is empty is not rendered. When both are empty the element renders `nothing`.

- [ ] **Step 1: Write the failing tests.**
  - `faq: clicking a question toggles aria-expanded and open`.
  - `faq single: opening one closes the others`.
  - `faq answers are light DOM`: `item.textContent` contains the answer while the item is closed.
  - `badges: only ios rendered when android-href empty`.
  - `badges: renders nothing when both empty`.
  - Extend `every sd tag is defined` to include `sd-faq`, `sd-faq-item` and `sd-store-badges`.
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Implement both components.**
- [ ] **Step 4: Run `npx vite build && npx vitest run`.** All tests pass.
- [ ] **Step 5: Commit** as `feat(themes-base): sd-faq and sd-store-badges`.

### Task 6: Kit page shell (Razor layout, brand tokens, brand settings schema)

**Files:**
- Create in `SplatDev.Umbraco.Themes.Base/`: `Views/SdKit/_SdLayout.cshtml`, `Views/SdKit/_ViewImports.cshtml`, `Rendering/BrandTokens.cs` and `Rendering/SdPage.cs`.
- Modify: the `.csproj` (Razor SDK) and `Config/umbraco.yml` (adds the `sdBrandSettings` composition).
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/BrandTokensTests.cs` and `KitLayoutTests.cs`.

**Interfaces:**
- `BrandTokens.Render(IReadOnlyDictionary<string, string?> values): string` returns a `:root{...}` declaration block. It contains only values that pass validation, and returns an empty string when nothing is valid.
  - Keys and the tokens they set: `brandPrimary`, `brandAccent`, `brandInk` and `brandSurface` set `--sd-color-*`. `fontDisplay` and `fontBody` set `--sd-font-*`. `radius` sets `--sd-radius`.
  - Colours must match `^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$`, and the `#` is added when it is missing.
  - Fonts must match `^[A-Za-z0-9 \-]{1,48}$` and are emitted quoted, followed by a generic fallback (`, serif` for display, `, sans-serif` for body).
  - Radius must match `^[0-9]{1,2}(\.[0-9]{1,3})?(px|rem)$` (R10: fractional values such as `0.5rem` are allowed).
- `BrandTokens.FromContent(IPublishedContent? root): IReadOnlyDictionary<string, string?>` reads those aliases where `root.HasProperty(alias)`.
- `SdPage.Culture(IVariationContextAccessor accessor): string` returns `VariationContext?.Culture`, falling back to `CultureInfo.CurrentUICulture.Name`.
- `SdPage.GraphQLPath(IConfiguration config): string` returns `config["SplatDev:GraphQL:Path"]`, or `"/graphql"` when that is empty.
- `SdPage.CoreModuleUrl` / `SdPage.LitModuleUrl` (consts) are the unversioned module URLs (R8 replaced `AssetVersion` and the import map).
- The YAML adds the composition `sdBrandSettings` with the seven aliases above. Colours use the `sdBrandColor` data type (an EyeDropper that stores plain hex); fonts and radius use `textStringShort`. Kits compose it, together with `siteRoot`, into their root.

- [ ] **Step 1: Write the failing tests in `BrandTokensTests`.**
  - `ValidHex_WithoutHash_IsNormalised`: `brandPrimary="8056D1"` gives `--sd-color-primary:#8056D1`.
  - `StyleBreakout_IsDropped`: `brandPrimary="#fff}</style><script>"` gives `""`.
  - `FontWithSemicolon_IsDropped`.
  - `Font_IsQuotedWithFallback`: `fontDisplay="Space Grotesk"` gives `--sd-font-display:"Space Grotesk", serif`.
  - `Radius_RejectsUnits`: `"8vh"` is dropped and `"8px"` is kept.
  - `Empty_ReturnsEmptyString`.
- [ ] **Step 2: Write the failing tests in `KitLayoutTests`.**
  - `KitLayout_IsCompiledIntoBaseAssembly`: the Base assembly carries a `RazorCompiledItemAttribute` whose identifier is `/Views/SdKit/_SdLayout.cshtml`.
  - `LegacyViews_AreNotCompiled`: there is no compiled item for `/Views/Home.cshtml` or `/Views/Shared/_Layout.cshtml`.
  - `LayoutScriptPaths_ExistInDist`: every `/App_Plugins/ThemesBase/dist/*.js` path that appears in `_SdLayout.cshtml` exists as an embedded resource.
  - `Yaml_DeclaresSdBrandSettings`: the parsed `umbraco.yml` has the composition with all seven aliases.
- [ ] **Step 3: Run them and confirm they fail.**
- [ ] **Step 4: Switch Base to the Razor SDK.**
  - Change it to `Sdk="Microsoft.NET.Sdk.Razor"` with `<AddRazorSupportForMvc>true</AddRazorSupportForMvc>`.
  - Restrict compilation to `Views/SdKit/**`. Remove the other `Views/**` files from `Content` and Razor compilation, and keep their existing `None` items unchanged.
- [ ] **Step 5: Implement `_SdLayout.cshtml`** (`@inherits UmbracoViewPage`).
  - **`<html>`:** `lang`, `data-sd-culture` and `data-sd-graphql`.
  - **`<head>`:** the meta, canonical and noindex handling copied from Base's `_Layout.cshtml`, then the `head` section, then `<style>@Html.Raw(BrandTokens.Render(...))</style>` only when non-empty (R14: after the head section, so editor values beat kit defaults).
  - **Scripts:** `<script type="module" src="@SdPage.CoreModuleUrl">` only (R8: no import map, no `?v=`).
  - **Header:** the `header` section, or the default `sd-nav`.
    - The logo comes from `siteLogo`, falling back to `siteName`.
    - Links are the root's visible children without `hideFromMenu`, labelled `menuTitle` or `Name`.
    - The CTA comes from `headerCta`, labelled with its title or the linked page's name, and is omitted when neither exists (R15: no fallback text).
  - **Body:** `<main id="main-content">@RenderBody()</main>`.
  - **Footer:** the `footer` section, or the default `sd-footer`.
    - `legal` holds `copyright`.
    - `social` holds whichever of `linkedIn`, `twitter`, `facebook` and `instagram` are set.
  - **Consent and sections:** the `consent` section, or else an `sd-consent-banner` with a dictionary-free English default message (R15), then the `scripts` section.
  - Every root property read is guarded with `HasProperty`, so a root without `siteRoot` still renders.
- [ ] **Step 6: Run `dotnet test SplatDev.Umbraco.Themes.Tests --filter "BrandTokensTests|KitLayoutTests|BaseAssetsTests"`.** All pass.
- [ ] **Step 7: Commit** as `feat(themes-base): kit layout, brand tokens and sdBrandSettings`.

### Task 7: Live check on the Umbraco 17 baseline, and the README

**Files:**
- Create: `test-environments/Umbraco17.Baseline/Fixtures/SdCoreFixtureComposer.cs` and `tools/sd-core-smoke.sh`.
- Modify: `test-environments/Umbraco17.Baseline/Umbraco17.Baseline.csproj`, which adds a ProjectReference to `SplatDev.Umbraco.Themes.Base`.
- Create: `tools/capture-dashboards/sd-core-check.mjs`.
- Modify: `SplatDev.Umbraco.Themes.Base/README.md`.

**Interfaces:** Consumes everything above. The baseline already references `SplatDev.Umbraco.Headless.GraphQL` and has the `GRAPHQL_SMOKE_FIXTURE` courses from plan 1.

- [ ] **Step 1: Write the fixture.**
  - It is active only when `SD_CORE_FIXTURE=1`, runs on `UmbracoApplicationStartedNotification` and is idempotent through fixed GUIDs.
  - It creates the document type `sdCoreProbe`, composed with `siteRoot` and `sdBrandSettings`.
  - It creates a template whose content sets `Layout = "/Views/SdKit/_SdLayout.cshtml";` and renders, with slotted text, every core tag:
    - `sd-section` with all five slots,
    - `sd-button`, `sd-marquee` and `sd-before-after`,
    - `sd-faq` with two items,
    - `sd-store-badges` with only `ios-href`,
    - and a `<sd-section id="probe-courses">` with one server-rendered course `<article slot="items">`.
  - It publishes an en-US page at `/sd-core-probe/` (`brandPrimary=#8056D1`) and its pt-BR variant.
  - Save before Publish, and check both results.
- [ ] **Step 2: Write `tools/sd-core-smoke.sh <baseUrl>`** (bash, curl and jq). It exits non-zero on any failure and prints one line per check.
  - The raw HTML contains every slotted probe string.
  - `/App_Plugins/ThemesBase/dist/core.js` and `/lit.js` return 200 with a JavaScript content type.
  - No import map script is present (R8), and `core.js`/`lit.js` carry `Cache-Control: no-cache`.
  - The `<style>` block contains `--sd-color-primary:#8056D1`.
  - `data-sd-culture` is `en-US` on the en-US page and `pt-BR` on the pt-BR page.
- [ ] **Step 3: Write `sd-core-check.mjs`** (Playwright, run through `tools/capture-dashboards/run-baseline.sh 17`). Its checks:
  - Every `sd-*` tag is defined, and there are no console errors or failed requests.
  - The consent banner shows. After "Essential only" and a reload it is hidden, and `localStorage['sd-consent']` holds `analytics:false`.
  - With `reducedMotion: 'reduce'` the marquee has the `paused` state.
  - In the page, `gql(COURSES, {first: 1})` returns at least one course for `pt-BR`.
  - With `/graphql` routed to a 500 (`page.route`), a `GqlController` attached to `#probe-courses` leaves its server-rendered article in place.
- [ ] **Step 4: Run it live.**
  - Rebuild the baseline in the foreground with a long timeout. Builds have taken 30+ minutes here; do not use Monitors or background waits.
  - In ONE command: start the site with `SD_CORE_FIXTURE=1 GRAPHQL_SMOKE_FIXTURE=1`, poll the port with a bounded wait, run both checks, then stop the site.
  - All checks pass. Record their output in the report.
  - The Base YAML installs once on this database. If Base's `umbraco.yml` fails to install (the composition clash seen before), that is a real finding: fix the YAML.
- [ ] **Step 5: Update the README.**
  - Add a "Kit core (Umbraco 17)" section covering: the Contract block (module URLs and the kit build recipe, globals, slots, tokens, consent), the layout path and sections, `sdBrandSettings`, and the fact that brand values are validated.
  - Note: sites that already installed Base 1.x keep their `.done` sentinel, so `sdBrandSettings` installs only on new sites. Delete `config/themes/base/umbraco.yml.done` to reinstall.
  - Complete the `2.0.0` changelog entry.
- [ ] **Step 6: Run the guards** from Task 1 Step 5, plus `npx vitest run` and `dotnet test SplatDev.Umbraco.Themes.Tests`.
- [ ] **Step 7: Commit** as `test(themes-base): live kit-core checks on the Umbraco 17 baseline; README`.
