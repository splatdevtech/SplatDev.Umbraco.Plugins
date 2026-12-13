# Corporate kit 2.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `SplatDev.Umbraco.Themes.Corporate` 2.0.0, the first startup kit: every section a Lit
component on the Base 2.0 core, the schema in YAML, content in en-US, es-ES and pt-BR, and
"Selected work" and "Latest insights" refreshed through `SplatDev.Umbraco.Headless.GraphQL`.

**Architecture:** Three layers, built in order.
- **Yaml2Schema 1.3.0** gains culture variation for document types, properties and content, and
  converts YAML `true`/`false` in data-type config to real booleans. The kits need both, and the
  spec says missing Yaml2Schema features are added there, not worked around in a kit.
- **Themes.Base 2.1.0** adds a shared `KitInstaller`, which all three kits use to install their
  YAML in one fixed order. Base's brand types move into a separate YAML with their own guard file,
  so sites upgrading from 1.x get them too (closes R13).
- **Corporate 2.0.0** is rebuilt as a kit:
  - YAML schema with `corp*` aliases, plus the GraphQL contract's `kit*` types;
  - Razor views compiled into the assembly under `/Views/CorpKit/`; each Umbraco template is a
    one-line wrapper around one of them;
  - `corp-*` Lit components in `client/`;
  - optional sample content in all three languages.

**Tech Stack:**
- Umbraco 17.8.2 on net10.0. Yaml2Schema keeps net8.0 as well.
- Lit 3, Vite 6 in library mode, Vitest 4 with jsdom.
- xUnit, FluentAssertions 7, Moq.
- YamlDotNet, the version Yaml2Schema already pins.

**Spec:** `docs/superpowers/specs/2026-12-10-umbraco-startup-kits-design.md`. The kit-facing
contract from plan 2 is in `SplatDev.Umbraco.Themes.Base/README.md` ("Kit core"), and the GraphQL
contract is in `SplatDev.Umbraco.Headless.GraphQL/README.md`.

## Global Constraints

**Versions**
- Corporate's package id, assembly name and folder stay `SplatDev.Umbraco.Themes.Corporate`. It
  targets net10.0 only, and its `<Version>` becomes `2.0.0` in the **last task only** (it stays at
  `2.0.0-preview.1` until then).
- Yaml2Schema keeps `net8.0;net10.0`. Every change must build and pass its tests on both targets.
  It goes from 1.2.2 to `1.3.0`.
- Themes.Base goes from 2.0.0 to `2.1.0`.
- Every changed package gets a `### <version> — <date>` README changelog entry, in plain sentences,
  directly above `## License`.

**Front end**
- No import map. The kit imports `/App_Plugins/ThemesBase/dist/core.js` and
  `/App_Plugins/ThemesBase/dist/lit.js` by exact URL. Rollup config:
  `external: ['lit', /^lit\//, '@splatdev/themes-core']` plus `output.paths`, as given in Base's
  README.
- Kit token defaults are declared on `:where(:root)`. Never set `--sd-*` on `:host` or anywhere
  inside a shadow root.
- Corporate look, from the canvas board "Corporate":
  - primary `#8056D1`, accent `#9d7be0`, ink `#0a0a0a`, surface `#ffffff`, muted `#555555`;
  - display and body font `"Zalando Sans"`, radius `20px`.
- Component prefix `corp-`. The built bundle is `App_Plugins/ThemesCorporate/dist/corporate.js`.
- Server-rendered content stays as the fallback. A component never replaces its light-DOM children
  with an empty state when a GraphQL request fails.

**Content and languages**
- Languages: `en-US` (default on a new site), `es-ES`, `pt-BR`. Content properties vary by culture.
  Settings, brand, layout-only and numeric properties stay invariant.
- Every UI string a component or view shows comes from an Umbraco dictionary item under `Corp.`,
  shipped in all three languages. The views and the Lit components contain no hard-coded user-facing
  English.
- Sample copy uses bracketed placeholders (`[Company]`, `[00]+`), never invented facts. It is
  installed only when `SplatDev:Themes:Corporate:SampleContent` is `true` (default `false`).

**Packaging**
- Static assets are embedded `App_Plugins/**` with the generated `EmbeddedAppPluginsComposer`
  pattern: compose the file provider, never assign it.
- Every project stays in `SplatDev.Core.sln`.

**Tests**
- C# tests pass with `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`, which is how CI runs.
- Run vitest from a local-disk copy of `client/`, because it hangs on the `/mnt/e` mount.

## Review Focus

1. **A site that already ran Corporate 1.x, or any other theme.** The installer must not skip
   Corporate 2.0 because 1.x's `config/themes/corporate/umbraco.done` exists. It must not reuse or
   clobber Base's `homePage`, `standardPage`, `home` or `standardPage` aliases. It must not throw
   `InvalidCompositionException` from a property alias that both `siteRoot` and the Corporate root
   define. (Tasks 2 and 3.)
2. **A second kit on the same site.** It is refused with one logged error and installs nothing; the
   site keeps running. (Task 2.)
3. **A culture the content was not translated into.** A page requested in es-ES whose variant was
   never published returns 404 like any unpublished page. GraphQL `caseStudies(culture:"es-ES")`
   leaves it out, and the work grid keeps its server-rendered cards. (Tasks 1, 6 and 7.)
4. **A GraphQL failure or a slow network on the home page.** The work filter keeps the
   server-rendered cards and shows a visible error line from the dictionary, not "no items".
   Clicking another filter while a request is in flight shows the result of the last click only.
   (Task 4.)
5. **YAML config written by people.** `multiple: false`, `showAlpha: false` and numbers (`max: 10`)
   arrive in Umbraco as bool and int. A string that only looks like a bool (`label: "true"`, quoted)
   stays a string. (Task 1.)

---

### Task 1: Yaml2Schema 1.3.0 — culture variation and typed config

**Files:**
- Modify: `SplatDev.Umbraco.Plugins.Yaml/SplatDev.Umbraco.Plugins.Yaml2Schema/src/Models/YamlModels.cs`
- Modify: `…/Yaml2Schema/src/Services/DataTypeCreator.cs` (`ApplyConfig`)
- Modify: `…/Yaml2Schema/src/Services/DocumentTypeCreator.cs` (create and update paths)
- Modify: `…/Yaml2Schema/src/Services/ContentCreator.cs`
- Modify: `…/Yaml2Schema/src/Services/YamlParser.cs`, only if scalar typing needs to happen at parse time
- Modify: `…/Yaml2Schema/README.md` and the `.csproj` (`<Version>1.3.0</Version>`)
- Test: `SplatDev.Umbraco.Plugins.Yaml/SplatDev.Umbraco.Plugins.Yaml2Schema.Tests/` (new files
  `ConfigCoercionTests.cs`, `CultureVariationTests.cs`)

**Interfaces:**
- Produces YAML keys that later tasks write:
  - on `YamlDocumentType`: `variesByCulture: bool` (default `false`);
  - on `YamlProperty`: `variesByCulture: bool` (default `false`, and only meaningful when the type
    varies);
  - on `YamlContent`: `cultures: Dictionary<string, YamlContentCulture>`, where
    `YamlContentCulture` has `name: string`, `properties: Dictionary<string, object>` and
    `isPublished: bool` (default true).
  - When `cultures` is set, the top-level `name` and `properties` are the invariant ones.
- Produces `internal static object CoerceConfigScalar(object? value)` in `DataTypeCreator`:
  - a plain (unquoted) `true`/`false` becomes `bool`;
  - an integer literal becomes `int`;
  - a decimal literal becomes `decimal`;
  - anything else is returned unchanged.
  - This applies recursively inside lists and dictionaries.

Quoted and plain scalars must be told apart. YamlDotNet loses the difference once a scalar is
deserialised as `object`, so either deserialise config with a node-type-aware converter (a
`INodeTypeResolver` or custom `IYamlTypeConverter` for the config dictionary), or parse the
`config` mapping as a `YamlMappingNode` and read each `YamlScalarNode.Style`. Pick whichever keeps
`YamlParser`'s public API unchanged.

- [ ] **Step 1: Write the failing tests**

`ConfigCoercionTests`:
- `Plain_bools_become_bool`: YAML `config: { multiple: false, showAlpha: true }` → `config["multiple"]` is `false` (bool) and `config["showAlpha"]` is `true` (bool).
- `Quoted_bool_stays_string`: `label: "true"` → `"true"` (string).
- `Numbers_become_numbers`: `max: 10, step: 0.5` → `10` (int), `0.5m` (decimal).
- `Nested_values_are_coerced`: `validationLimit: { min: 0, max: 3 }` → ints. `items: [a, b]` still ends up as `List<string>` (the existing `ApplyConfig` behaviour is kept).
- `Version_like_string_stays_string`: `version: 1.2.3` → `"1.2.3"`.

`CultureVariationTests`, using Moq'd `IContentTypeService` and `IContentService` as the existing
tests do:
- `DocType_variesByCulture_sets_ContentVariation_Culture`, and the same for a property.
- `Property_variesByCulture_on_invariant_type_is_ignored_with_warning`.
- `Update_path_applies_variation_change`: an existing type with `update: true` gets `Variations` changed.
- `Content_cultures_set_names_and_values_per_culture`: `SetCultureName` is called for `en-US` and `pt-BR`, and `SetValue(alias, value, culture)` is called with the culture.
- `Content_cultures_publish_saves_first_then_publishes_listed_cultures`: `Save` before `Publish(content, ["en-US","pt-BR"])`. A culture with `isPublished: false` is left out.
- `Invariant_content_still_publishes_with_empty_culture_array`: this is the existing behaviour on net10.0.
- `Unknown_culture_is_skipped_with_warning`: the culture is not a site language, so nothing is set for it and the call does not throw.

- [ ] **Step 2: Run them and watch them fail**

Run: `dotnet test SplatDev.Umbraco.Plugins.Yaml/SplatDev.Umbraco.Plugins.Yaml2Schema.Tests -f net10.0 --filter "FullyQualifiedName~ConfigCoercion|FullyQualifiedName~CultureVariation"`
Expected: FAIL. The new members don't exist yet.

- [ ] **Step 3: Implement the model fields, the config coercion and the culture handling**

- Set `ContentVariation.Culture` or `ContentVariation.Nothing` from the flags.
- On net10.0, publish with `IContentService.Save` then `Publish(content, cultures)`.
- On net8.0, use `SaveAndPublish(content, culture)` once per culture.
- Read the site languages with `ILanguageService` (net10.0) or `ILocalizationService` (net8.0), as
  `LanguageCreator` already does per target.

- [ ] **Step 4: Run the whole Yaml2Schema test project on both targets**

Run: `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 dotnet test SplatDev.Umbraco.Plugins.Yaml/SplatDev.Umbraco.Plugins.Yaml2Schema.Tests`
Expected: all pass on net8.0 and net10.0, with no regressions in the existing tests.

- [ ] **Step 5: README and changelog**

- Document `variesByCulture` and `cultures:` with one YAML example each.
- Add a note that plain YAML booleans and numbers in data-type `config` now reach Umbraco typed.
  This fixes `false` being read as on, which was a bug in every theme that wrote one.
- Changelog `### 1.3.0 — <date>`. Bump the version.

- [ ] **Step 6: Commit**

```bash
git add <the files above by name>
git commit -m "feat(yaml2schema): culture variation for types and content; typed data-type config (1.3.0)"
```

---

### Task 2: Themes.Base 2.1.0 — shared KitInstaller and the brand-schema upgrade

**Files:**
- Create: `SplatDev.Umbraco.Themes.Base/Kits/KitInstaller.cs`, `Kits/KitInstallOptions.cs`, `Kits/KitLock.cs`
- Create: `SplatDev.Umbraco.Themes.Base/Config/brand.yml`, holding `sdBrandColor` and `sdBrandSettings`, moved out of `umbraco.yml`
- Modify: `SplatDev.Umbraco.Themes.Base/Config/umbraco.yml`: remove those two
- Modify: `SplatDev.Umbraco.Themes.Base/Composers/BaseThemeComposer.cs`: install `umbraco.yml` as before, then `brand.yml` under its own guard
- Modify: `SplatDev.Umbraco.Themes.Base/SplatDev.Umbraco.Themes.Base.csproj`: embed `brand.yml`; `<Version>2.1.0</Version>`; a `ProjectReference` to Yaml2Schema is already present
- Modify: `SplatDev.Umbraco.Themes.Base/README.md`: replace the "Upgrading from 1.x" note and add a "Kit installer" section and the changelog
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/KitInstallerTests.cs`, `BaseBrandSchemaTests.cs`

**Interfaces:**
- Produces:
  ```csharp
  public sealed record KitInstallOptions(
      string KitName,              // "corporate" — folder under config/themes/ and lock owner
      Assembly ResourceAssembly,
      string SchemaResource,       // embedded YAML: languages, data types, doc types, templates, dictionary
      string? SampleContentResource, // embedded YAML: content only; null = none
      bool InstallSampleContent,
      string SchemaVersion);       // e.g. "2.0.0"; the guard is config/themes/<kit>/kit-<SchemaVersion>.done
  public sealed class KitInstaller   // registered in DI by BaseThemeComposer
  {
      public Task<KitInstallResult> InstallAsync(KitInstallOptions options, CancellationToken ct);
  }
  public enum KitInstallResult { Installed, AlreadyInstalled, RefusedOtherKit, Failed }
  ```
- Install order:
  1. languages: add the missing ones, and never change an existing default;
  2. data types;
  3. document types;
  4. templates;
  5. `LinkTemplatesToDocumentTypes`;
  6. `LinkBlockListElementTypes`;
  7. dictionary items;
  8. sample content, if enabled and the schema step succeeded.
- **Kit lock:** `config/themes/kit.lock` holds the name of the first kit installed.
  - Another name → `RefusedOtherKit`. Log one error that names both kits, and install nothing.
  - The same name → proceed.
- **Failures:** log, return `Failed`, write no guard file, and never throw. This runs from
  `UmbracoApplicationStartedNotification`, so an exception would take the site down.
- **Guard files:**
  - Base's brand guard is `config/themes/base/brand-2.1.0.done`.
  - `umbraco.yml` keeps its existing `umbraco.yml.done` guard, so 1.x sites skip it as before.
    Its templates are never overwritten, because Yaml2Schema skips a template that already exists.
  - `brand.yml` installs on every site that lacks its own guard, 1.x upgrades included.

- [ ] **Step 1: Write the failing tests** (Moq the Yaml2Schema creators behind a thin interface
  where needed; temp directory as content root)
  - `Install_runs_steps_in_order`: languages, data types, doc types, templates, link templates, link block lists, dictionary, content (recorded call order).
  - `Second_kit_is_refused_and_installs_nothing`: lock says `clinic`, so installing `corporate` returns `RefusedOtherKit`, calls no creators, and logs exactly one error.
  - `Guard_is_versioned`: a `kit-1.0.0.done` file present does not stop schema version `2.0.0`.
  - `Failure_writes_no_guard_and_does_not_throw`.
  - `Sample_content_skipped_when_disabled_or_resource_null`.
  - `Existing_default_language_is_kept`: the site default is `pt-BR` and the YAML says `en-US`, so the default stays `pt-BR` and the other languages are added.
  - `BaseBrandSchemaTests.Brand_yaml_holds_only_brand_types` and `Umbraco_yaml_no_longer_defines_them`.
  - `BaseBrandSchemaTests.Brand_installs_when_only_legacy_done_exists`: `umbraco.yml.done` is present and `brand-2.1.0.done` is absent, so the brand YAML installs.

- [ ] **Step 2: Run and watch them fail**

Run: `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 dotnet test SplatDev.Umbraco.Themes.Tests --filter "FullyQualifiedName~KitInstaller|FullyQualifiedName~BaseBrandSchema"`
Expected: FAIL.

- [ ] **Step 3: Implement it.** Move the two YAML blocks verbatim. Run the existing `ThemeYamlTests` and `KitLayoutTests` to show nothing else changed.

- [ ] **Step 4: Run the full theme tests.** Expected: all pass (previously 187, plus the new ones).

- [ ] **Step 5: README, changelog `### 2.1.0`, commit**

```bash
git commit -m "feat(themes-base): shared KitInstaller with kit lock; brand schema installs on 1.x upgrades (2.1.0)"
```

---

### Task 3: Corporate schema — YAML, composer, project shape

**Files:**
- Rewrite: `SplatDev.Umbraco.Themes.Corporate/Config/umbraco.yml`
- Rewrite: `SplatDev.Umbraco.Themes.Corporate/Composers/CorporateThemeComposer.cs`
- Create: `SplatDev.Umbraco.Themes.Corporate/Composers/EmbeddedAppPluginsComposer.cs`, copied from Base's generated one with the folder `ThemesCorporate`
- Modify: `SplatDev.Umbraco.Themes.Corporate.csproj`:
  - `Microsoft.NET.Sdk.Razor`, compiling only `Views/CorpKit/**` (same item pattern as Base);
  - embedded `Config/*.yml` and `App_Plugins/**`;
  - `ProjectReference` to `SplatDev.Umbraco.Headless.GraphQL`.
- Delete: `Views/*.cshtml` (the 1.x views), `wwwroot/css/corporate-theme.css` and its `None` items
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/CorporateSchemaTests.cs`

**Interfaces:**
- Consumes `KitInstaller` from Task 2, and the YAML keys and typed config from Task 1.
- **Produces document type aliases** that Tasks 5–7 rely on. Every Corporate type is prefixed, to
  avoid Base's `homePage` and `standardPage`. This departs from the spec's "keeps the current doc
  types"; see the ruling in the handoff.
  - **Root and pages.** `corpRoot` is the root: it composes `siteRoot` and `sdBrandSettings`,
    varies by culture, and is allowed at root. The page types are `corpHome`, `corpAbout`,
    `corpServices`, `corpTeam`, `corpContact`, `corpPage` (standard page), `corpWorkList`
    (children `kitCaseStudy`) and `corpInsightsList` (children `kitArticle`).
  - **GraphQL contract types.** The property aliases must equal `KitContentTypes.Props`:
    - `kitCaseStudy`: `industry` (`textStringShort`), `summary` (`textArea`), `image` (`imagePicker`), `body` (`richTextEditor`);
    - `kitArticle`: `summary`, `image`, `publishDate` (date picker), `body`;
    - `kitTestimonial`: `quote`, `authorName`, `authorRole`, `kind`, `photo`.
  - **Element types.** `corpServiceItem`, `corpStatItem`, `corpLogoItem` and
    `corpTeamMember`, used in Block Lists `corpServices`, `corpStats`, `corpLogos` and `corpTeam`.
  - **No duplicate properties.** `corpRoot` defines **no** property whose alias exists on `siteRoot` (`siteName`, `siteTagline`, `siteLogo`, `siteEmail`, `copyright`, the social fields, `headerCta`) or on `sdBrandSettings`.
  - **Culture variation.** The types vary by culture. Text, rich-text and the `kit*` text
    properties vary. Images, numbers, dates, `industry` and `kind` stay invariant.
- **Templates.** Aliases are `corpHome`, `corpAbout`, `corpServices`, `corpTeam`, `corpContact`,
  `corpPage`, `corpWorkList`, `corpCaseStudy`, `corpInsightsList` and `corpArticle`. Each one's
  `content` is exactly:
  ```cshtml
  @inherits Umbraco.Cms.Web.Common.Views.UmbracoViewPage
  @{ Layout = "/Views/CorpKit/_CorpLayout.cshtml"; }
  @await Html.PartialAsync("/Views/CorpKit/Pages/<Name>.cshtml")
  ```
- **Languages:** `en-US` (`isDefault: true`), `es-ES` and `pt-BR`.
- **Dictionary items.** Keys under `Corp.`, each with all three translations. At least:
  - **Links and buttons:** `Corp.LearnMore`, `Corp.AllServices`, `Corp.SeeAllWork`, `Corp.ReadMore`.
  - **Work filter and errors:** `Corp.Filter.All`, `Corp.Filter.Label`, `Corp.Error.LoadFailed`.
  - **Section labels:** `Corp.Insights.Title`, `Corp.Work.Title`, `Corp.TrustedBy`.
  - **Consent banner:** `Corp.Consent.Message`, `Corp.Consent.Accept`, `Corp.Consent.Reject`,
    `Corp.Consent.Label`.
  - **Footer:** `Corp.Footer.Rights`.
- **Composer.** `[ComposeAfter(typeof(BaseThemeComposer))]`, plus a `UmbracoApplicationStartedNotification`
  handler that calls `KitInstaller.InstallAsync` with:
  - `KitName "corporate"`;
  - `SchemaVersion "2.0.0"`;
  - the sample content resource `Config/sample-content.yml` from Task 6. Until that file exists,
    pass `null`;
  - `InstallSampleContent` read from `SplatDev:Themes:Corporate:SampleContent`.

- [ ] **Step 1: Write the failing tests** (parse the embedded YAML with `YamlParser`)
  - `Yaml_parses_and_defines_every_listed_alias`.
  - `No_alias_collides_with_Base`: no document type or template alias in Corporate's YAML also appears in Base's `umbraco.yml` or `brand.yml`, except the ones referenced as compositions.
  - `CorpRoot_has_no_property_alias_from_its_compositions`.
  - `Kit_types_match_GraphQL_contract`: for `kitCaseStudy`, `kitArticle` and `kitTestimonial`, every alias in `KitContentTypes`'s list for that type is present. Reference the GraphQL project from the test project, or read the constants by reflection.
  - `Every_template_is_the_one_line_wrapper_for_an_existing_view`: the `Views/CorpKit/Pages/<Name>.cshtml` named in each template exists in the project directory. This goes red until Task 5; mark it `[Trait("Category","InDevelopment")]` for now and remove the trait in Task 5.
  - `Every_dictionary_item_has_en_es_pt`.
  - `Plain_false_in_config_is_bool`: run the corporate YAML's `imagePicker` config through `CoerceConfigScalar`, and `multiple` comes out as `false` (bool).

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Write the YAML, composer and csproj; delete the 1.x views and CSS.**

- [ ] **Step 4: Run the tests and build the solution.** Expected: the tests pass, `dotnet build SplatDev.Core.sln -c Release` reports 0 errors, and `tools/check-solution-membership.sh` passes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(themes-corporate): kit schema in YAML (corp* types, kit* GraphQL types, en/es/pt) on KitInstaller"
```

---

### Task 4: Corporate client — `corp-*` Lit components

**Files:**
- Create: `SplatDev.Umbraco.Themes.Corporate/client/`, with `package.json`, `.npmrc` (`legacy-peer-deps=true`), `tsconfig.json`, `vite.config.ts` and `vitest.config.ts`, mirroring Base's client
- Create: `client/src/corporate.ts` (the entry point that registers every element) and `client/src/kit.css` (`:where(:root)` defaults, `@font-face` / `@import` of Zalando Sans)
- Create: `client/src/components/corp-hero.ts`, `corp-card.ts`, `corp-stats.ts`, `corp-quote.ts`, `corp-cta.ts`, `corp-work.ts` and `corp-insights.ts`
- Create: `client/src/__tests__/*.test.ts`
- Build output (committed): `App_Plugins/ThemesCorporate/dist/corporate.js` and `corporate.css`

**Interfaces:**
- Consumes from `@splatdev/themes-core`: `gql`, `GqlController`, `CASE_STUDIES`, `ARTICLES`,
  `readConfig`, `sd-section` and `sd-button`.
- Produces these elements and slots. The views in Task 5 write exactly these:

| Element | Slots | Attributes |
| --- | --- | --- |
| `corp-hero` | `eyebrow`, `title`, `lead`, `actions`, `media`, `badge` | |
| `corp-card` | `index`, `title`, default, `link` | `href` |
| `corp-stats` | default: one `<div data-stat>` per stat, containing `<strong>` and `<span>` | |
| `corp-quote` | default (the quote), `photo`, `name`, `role` | |
| `corp-cta` | `title`, default, `actions` | |
| `corp-work` | `title`, `items` (server-rendered `<a data-case>` cards) | `industries` (comma list), `first` (default 6), `all-label`, `filter-label`, `error-label` |
| `corp-insights` | `title`, `items` (server-rendered `<a data-article>` rows) | `first` (default 3), `error-label` |

- **`corp-work`.** Renders filter buttons from `industries` with the label `all-label`. On a
  click it calls `gql(CASE_STUDIES, { industry: v || null, first })`.
  - **Success:** it renders the results in its shadow `items` region and hides the slotted
    server cards. "All" restores them.
  - **Failure:** it shows the server cards plus `error-label` in a `role="status"` element.
  - **Rapid clicks:** an in-flight request is aborted (`AbortController` / `GqlController`
    signal), so only the last click's result is rendered.
  - **Filter buttons:** they carry `aria-pressed`.
- **`corp-insights`.** Refreshes once on connect with `gql(ARTICLES, { first })`. On failure it
  keeps the slotted rows.
- **Text.** No user-facing text comes from the component itself; every label arrives as an
  attribute or a slot.

- [ ] **Step 1: Write the failing tests** (jsdom; mock `gql` by `vi.mock` of the core module path)
  - `corp-work keeps server cards and shows error-label on failure`.
  - `corp-work renders results and sets aria-pressed on the chosen filter`.
  - `corp-work: second click aborts the first; only last result rendered` (resolve the first promise after the second).
  - `corp-work: All restores server cards without a request`.
  - `corp-insights keeps rows on failure; replaces on success`.
  - `no component sets --sd-* on :host` (scan the built `corporate.js` for `:host{…--sd-`).
  - `bundle imports core and lit by absolute URL only` (the built file contains `"/App_Plugins/ThemesBase/dist/core.js"` and `"/App_Plugins/ThemesBase/dist/lit.js"` and no bare `"lit"` import).
  - `kit.css declares tokens on :where(:root) only`.
  - `every element is defined once` (import the entry twice; no `customElements.define` error).

- [ ] **Step 2: Run them from a local-disk copy and watch them fail.**

Run: `rsync -a --exclude node_modules client/ "$TMPDIR/corp-client/" && cd "$TMPDIR/corp-client" && npm ci && npx vitest run`

- [ ] **Step 3: Implement the components; run `npx vite build`; copy `dist` back into `App_Plugins/ThemesCorporate/dist`.**

- [ ] **Step 4: Run the tests again.** Expected: all pass. Rebuild on `/mnt/e` and confirm the output is byte-identical to the committed dist.

- [ ] **Step 5: Commit the `client/` source, the lockfile and the dist.**

```bash
git commit -m "feat(themes-corporate): corp-* Lit sections; work filter and insights refresh via GraphQL"
```

---

### Task 5: Corporate views — the Razor shell for every page

**Files:**
- Create: `SplatDev.Umbraco.Themes.Corporate/Views/CorpKit/_ViewImports.cshtml` and `_CorpLayout.cshtml`
- Create: `Views/CorpKit/Pages/Home.cshtml`, `About.cshtml`, `Services.cshtml`, `Team.cshtml`, `Contact.cshtml`, `Page.cshtml`, `WorkList.cshtml`, `CaseStudy.cshtml`, `InsightsList.cshtml` and `Article.cshtml`
- Create: `SplatDev.Umbraco.Themes.Corporate/Rendering/CorpText.cs`, a dictionary helper
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/CorporateViewTests.cs`. Remove the Task 3 `InDevelopment` trait.

**Interfaces:**
- **`_CorpLayout.cshtml`:**
  - `Layout = "/Views/SdKit/_SdLayout.cshtml"`;
  - `@section head` holds `<link rel="stylesheet" href="/App_Plugins/ThemesCorporate/dist/corporate.css">` and `<script type="module" src="/App_Plugins/ThemesCorporate/dist/corporate.js">`;
  - `@section consent` holds an `sd-consent-banner` whose message and labels come from
    `Corp.Consent.*`;
  - then `@RenderBody()`;
  - it uses the default nav and footer from Base.
- **`CorpText`:** `public static string T(this ICultureDictionary d, string key, string fallback)`.
  It returns the dictionary value for the current culture, or else `fallback`. The fallback is the
  English text from the YAML, so a missing dictionary item never renders as empty.
- **Page views:**
  - Each view writes only Lit elements from Task 4 or Base, with the content in their slots. The
    only wrapper markup allowed is `<main>` content order.
  - Headings come from the editor, at the right level: one `<h1>` per page, sections `<h2>`.
  - **Home's work and insights sections** render the first `first` published `kitCaseStudy` and
    `kitArticle` children of the root's `corpWorkList` and `corpInsightsList`, as the slotted
    server markup.
  - **The work filter's `industries` attribute** holds the distinct `industry` values of those
    case studies, in tree order.
  - **Links and images:** every URL goes through `SdPage.SafeHref`, and every image has `alt`
    from the media item's name.

- [ ] **Step 1: Write the failing tests.** Follow the pattern of the existing `KitLayoutTests`, which assert on the `.cshtml` source and the compiled view types in the Corporate assembly:
  - `Every_page_view_compiles_into_the_assembly` (the Razor compiled item list contains all ten).
  - `Layout_chains_to_SdLayout_and_defines_head_and_consent`.
  - `Views_contain_no_hard_coded_UI_strings`. Every string literal passed to `T(...)` is a key from the YAML dictionary, and no view has text between tags other than Razor expressions. Implement it as a regex over the sources that allows only whitespace, `@…`, and the tag names from Task 4 and Base.
  - `Every_href_goes_through_SafeHref`.
  - `Home_server_renders_case_and_article_slots`.

- [ ] **Step 2: Run them and watch them fail. Step 3: Implement the views. Step 4: Run them and see them pass, plus all theme tests and a solution build.**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(themes-corporate): Razor shell views for every corp page, dictionary-driven text"
```

---

### Task 6: Sample content in three languages

**Files:**
- Create: `SplatDev.Umbraco.Themes.Corporate/Config/sample-content.yml`
- Modify: `CorporateThemeComposer.cs`: pass `SampleContentResource`
- Test: `SplatDev.Umbraco.Themes.Tests/Tests/CorporateSampleContentTests.cs`

**Interfaces:**
- **The content tree:** a `corpRoot` with a `corpHome` page, `corpAbout`, `corpServices`, `corpTeam`,
  `corpContact` and one `corpPage` (Privacy).
  - `corpWorkList` holds 3 `kitCaseStudy` items with industries `Retail`, `Health` and `Finance`.
  - `corpInsightsList` holds 3 `kitArticle` items.
  - There are 2 `kitTestimonial` items.
- **Text and translations:** the canvas text (the services' names and descriptions, the
  stats, the filter values) in en-US, translated to es-ES and pt-BR.
  - Facts are placeholders: `[Company]`, `[Client A]`, `[00]+`, `[Project title]`.
  - Every node publishes all three cultures.
  - Industry values are invariant English, as filter keys. Their labels come from the
    `Corp.Industry.<Value>` dictionary items (added in Task 3's YAML if they are missing).

- [ ] **Step 1: Write the failing tests:**
  - `Every_node_has_en_es_pt_names_and_values`;
  - `Only_placeholder_facts`: no digit appears outside `[...]` in any text property, except in dates;
  - `Types_and_aliases_exist_in_schema`: every `documentType` and property alias is defined in `umbraco.yml`;
  - `Off_by_default`: the composer reads `SampleContent` as `false` when it is unset.

- [ ] **Steps 2–4: Fail, implement, pass. Step 5: Commit.**

```bash
git commit -m "feat(themes-corporate): optional en/es/pt sample content (placeholders only)"
```

---

### Task 7: Live check on a fresh site, docs, 2.0.0

**Files:**
- Create: `tools/corp-kit-smoke.sh` and `tools/capture-dashboards/corp-kit-check.mjs`, modelled on `tools/sd-core-smoke.sh` and `sd-core-check.mjs`
- Modify: `test-environments/Umbraco17.Baseline/Umbraco17.Baseline.csproj`, adding a `ProjectReference` to Corporate if it is missing
- Modify: `SplatDev.Umbraco.Themes.Corporate/README.md` (rewrite for 2.0), `umbraco-marketplace.json` and the `.csproj` (`<Version>2.0.0</Version>`, a new `Description`)
- Modify: `SplatDev.Umbraco.Themes.Base/README.md`, only if the live run proves the docs wrong

**Run against a fresh database.** The baseline's existing database already holds Corporate 1.x and
other themes, which is exactly the case the kit lock refuses. Start the baseline on a new SQLite file
by overriding `ConnectionStrings__umbracoDbDSN` with an unattended install, and set:
- `SplatDev__Themes__Corporate__SampleContent=true`;
- `SD_CORE_FIXTURE` unset.

Never commit the database or the `config/themes/**` files the run writes.

**Checks.** Each one must pass, both with Security's CSP on and with no bypass.

*Smoke checks (`curl`):*
- **Pages:** each of the ten page types returns 200 in en-US, es-ES and pt-BR, and its raw HTML
  holds the slotted editor text. A page in es-ES shows the Spanish text.
- **Install log:** an install log line from `KitInstaller` with `Installed`; a restart logs
  `AlreadyInstalled`.
- **Sample data through GraphQL:** `caseStudies(culture:"pt-BR")` returns 3 items, and
  `articles(first:3)` returns 3.
- **Bundles:** `corporate.js` and `corporate.css` are served with status 200.

*Browser checks (Playwright):*
- **Components:** every `corp-*` and `sd-*` tag on the home page is defined, with no console
  errors.
- **Work filter:** clicking `Health` shows exactly the Health case study with
  `aria-pressed="true"`.
- **GraphQL failure:** with `/graphql` forced to 500 by route interception, the three server
  cards are still visible and the error label is shown.
- **Language:** the es-ES home shows Spanish consent banner text.

*Upgrade check (on a copy of the existing baseline database):*
- **Locked site:** on a site holding Corporate 1.x and other themes, startup logs
  `RefusedOtherKit`, or else installs cleanly. Either way the site starts and `/umbraco` returns
  200. Report which happened.

- [ ] **Step 1: Write the two scripts. Step 2: Run them. If anything fails, go back to the task that owns the failing code.**

- [ ] **Step 3: README for 2.0.** Cover:
  - what the kit is, and that it is for new sites only, with Umbraco 13 users pinned to 1.1.1;
  - installation, and the sample-content setting;
  - the page types and their aliases;
  - which sections load through GraphQL;
  - how to rebrand (`sdBrandSettings`), languages, the dictionary keys, and the one-kit-per-site rule.

  Add `### 2.0.0 — <date>` and set `<Version>2.0.0</Version>`. Run `tools/sync-readme-versions.py --check`.

- [ ] **Step 4: Full verification.**
  - `dotnet restore SplatDev.Core.sln` and a Release build, with 0 errors.
  - `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 dotnet test SplatDev.Core.sln -c Release --filter "Category!=Integration&Category!=InDevelopment"`.
  - The client vitest suites for Base and Corporate (local copy).
  - The guards: solution membership, version bumps and readme sync.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(themes-corporate)!: Corporate 2.0.0 — Lit kit on Base 2.1, en/es/pt, GraphQL work and insights"
```
