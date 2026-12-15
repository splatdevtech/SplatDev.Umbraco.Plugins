# Yaml2Schema

Import YAML document type definitions into Umbraco — creates and updates content types, media types, member types, and data types from YAML files.


<!-- screenshot:start -->

![Yaml2Schema dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.Yaml/SplatDev.Umbraco.Plugins.Yaml2Schema/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.Yaml2Schema.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.Yaml2Schema)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 17.x    | 10.0 | 1.3.0           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.Yaml2Schema
```

## Quick Start

No registration call is needed. The package ships Umbraco composers, so the `AddComposers()` already in the default `Program.cs` picks the plugin up as soon as the package is referenced.

## Configuration

Add to `appsettings.json`:

```json
{
  "UmbracoYaml2Schema": {
    "YamlPath": "umbraco.yml",
    "RunOnStartup": false,
    "OverwriteExisting": false
  }
}
```

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `YamlPath` | string | `umbraco.yml` | Path to the YAML definition file |
| `RunOnStartup` | bool | false | Import schemas automatically on application startup |
| `OverwriteExisting` | bool | false | Overwrite existing content types that match by alias |

## Usage

Place a YAML file (typically exported with `Schema2Yaml`) at the configured path. Use the Yaml2Schema dashboard in the Umbraco backoffice to review and import the definitions. If `RunOnStartup` is enabled, imports trigger automatically when the application starts.

```yaml
# Example YAML structure (abbreviated)
documentTypes:
  - alias: article
    name: Article
    properties:
      - alias: title
        name: Title
        dataType: Umbraco.TextBox
```

## Culture variation

A document type varies by culture when it sets `variesByCulture: true`, and so does each property that sets it too. A property can only vary on a type that varies; on an invariant type the key is ignored and a warning is logged. Leave the key out and the type is invariant, as before. With `update: true`, a missing key leaves the existing type's variation as it is, so an older YAML file never resets a type that varies.

```yaml
documentTypes:
  - alias: page
    name: Page
    variesByCulture: true
    tabs:
      - name: Content
        properties:
          - alias: title
            name: Title
            dataType: textString
            variesByCulture: true
          - alias: code
            name: Internal code
            dataType: textString      # invariant: one value for every language
```

Content for such a type lists its languages under `cultures:`, keyed by ISO code. Each culture has its own `name`, its own `properties` (the culture-varying ones), and `isPublished`, which defaults to true. The top-level `name` and `properties` are the invariant ones. When the node's own `isPublished` is true, it is saved and then published in every culture that is not marked `isPublished: false`. A culture that is not a language on the site is skipped with a warning, so create the languages under `languages:` in the same file.

```yaml
content:
  - alias: home
    name: Home
    documentType: page
    isPublished: true
    properties:
      code: H1
    cultures:
      en-US:
        name: Home
        properties:
          title: Welcome
      pt-BR:
        name: Início
        properties:
          title: Bem-vindo
      es-ES:
        name: Inicio
        isPublished: false        # written, not published yet
        properties:
          title: Bienvenido
```

A culture-varying property belongs under `cultures:`. Given at the top level it is skipped with a warning, whether or not the node has a `cultures:` block, instead of failing the import. A node whose type varies but which has no `cultures:` block is named after its `name:` in the site's default language, and published in that language, because Umbraco does not save a culture-variant page without a name.

## Links to other content

A URL Picker value can point at another node in the same file by that node's `alias:`, rather than at a fixed path. Yaml2Schema stores a real document link, so the link follows the page when it moves, and Umbraco writes its URL in the page's own language (`/es/contacto/` on the Spanish page).

```yaml
content:
  - alias: home
    documentType: page
    cultures:
      en-US:
        properties:
          ctaLink:
            content: contact        # the alias: of a node in this file
            title: Get in touch
      es-ES:
        properties:
          ctaLink:
            content: contact
            title: Contáctanos
    children:
      - alias: contact
        documentType: page
```

The links are written after every node in the file exists, so a page can link to a page further down. The page is then saved again and re-published in the languages that were published. An alias that no node in the file has is logged as a warning and the property is not written: it stays empty on a page the file creates, and keeps its current value on a page the file updates. Only page properties are resolved. A `content:` link inside a block-list item is logged as a warning and left out. Fixed `url:` links still work as before.

## Block lists

Block-list and single-block values (a list of mappings with `$type`, or one such mapping) are written in the format the running Umbraco reads: the current format on Umbraco 17, with each block's `contentKey`, its `values` and the `expose` entry Umbraco 17 needs to show a block, and the older `contentUdi` format on Umbraco 13. Each value inside a block is converted for its element type's property the same way a page value is, so a URL, a media name or `true` on a toggle is stored as that property expects. A key the element type does not have is skipped with a warning. The Umbraco 17 format is checked against Umbraco's own block models in the tests. The Umbraco 13 build is only compiled, not tested.

## Data-type config values

Plain YAML booleans and numbers in a data type's `config:` now reach Umbraco typed: `multiple: false` arrives as the boolean `false`, `maxNumberOfItems: 1` as a number, `step: 0.5` as a decimal. Before 1.3.0 they arrived as the strings `"false"`, `"1"` and `"0.5"`, and Umbraco read the string `"false"` as on. That is why image pickers in every theme that wrote `multiple: false` still allowed several images. Quote a value that must stay text, such as `label: "true"` or `code: "007"`. Values like `1.2.3` stay text without quotes. A plain list under `items:`, such as dropdown or checkbox-list options, keeps its text exactly as written, so `items: [10, 20]` is still the options `"10"` and `"20"`. Only data-type config is affected. Content, media and member property values are read as before.

## Known Limitations

- When `OverwriteExisting` is false, matching content types are skipped — no merge or partial update support
- Startup imports block application startup until complete, which may impact boot time for large schemas
- YAML format must match the structure produced by `Schema2Yaml`; hand-written YAML files may fail validation

## Changelog

### 1.3.0 — 2026-12-13

Document types, properties and content can now vary by culture. Set `variesByCulture: true` on a document type and on each property that should vary. Then give content a `cultures:` block with a name and values for each language (en-US, es-ES, pt-BR and so on). The node is saved first and then published in the languages you list. A language that is not on the site is skipped with a warning instead of failing the import. YAML without the new keys behaves exactly as before, and `update: true` without `variesByCulture` leaves an existing type's variation alone. See "Culture variation" above.

Plain booleans and numbers in a data type's `config:` now reach Umbraco as real booleans and numbers. Before, `false` arrived as the string `"false"`, which Umbraco read as on. Every theme that wrote `multiple: false` on an image picker still got a picker that allowed several images. Quoted values stay text, and so does a plain list under `items:`. See "Data-type config values" above. A file with a duplicate key under `config:` still imports: the last value wins, as before, the configs of that file stay untyped, and a warning names the problem.

Block lists and single blocks are now written in Umbraco 17's own format on Umbraco 17, with the `expose` entry it needs to show a block. Umbraco 13 keeps the older format. The values inside a block are now converted for the element type's properties, so links, media and toggles inside blocks are stored the way Umbraco expects instead of as raw YAML text. See "Block lists" above.

A URL Picker can now link to another page in the same file by its alias: `ctaLink: { content: contact, title: Get in touch }`. The link is a real document link, so it follows the page and gets the right URL in each language, which a fixed `url: /contacto/` could not do once a site has language prefixes. See "Links to other content" above.

A culture-varying property given at the top level is now skipped with a warning, even on a node with no `cultures:` block, instead of stopping the import. A node of a varying type with no `cultures:` block is named and published in the site's default language.

### 1.2.2 — 2026-12-06

Updating an existing document type no longer adds a property the type already has. When the YAML put that property on a tab the type did not have yet, the whole tab was added without checking, so the type ended up with two properties of the same alias, and Models Builder then refused to build any model for the site. It happened whenever two themes defined the same type: install Portfolio and Corporate together and Contact Page gained a second `formHeadline`. Aliases are now compared case-insensitively, including properties inherited from compositions, and a new tab whose properties all already exist is not added.

A property is also no longer added when a composition already provides it, or when a type composing the one being updated already defines it. Either way Umbraco rejected the save, and because that error was rethrown the rest of the YAML file was abandoned too: on a site with Blog, Conference, Hotel or Portfolio installed, the Base theme failed to install on every startup because their page types already had their own `title` and `heroImage`. The property is now skipped with a warning in the log naming the type that already has it.

A site that already has the duplicate keeps it: open Settings → Document Types → Contact Page and delete the `formHeadline` on the Form tab. Its values are lost, but only the copy on the Content tab was ever shown on the page.

### 1.2.1 — 2026-12-04

The README no longer lists Umbraco 13. This package is for Umbraco 17 only: it has no Umbraco 13 backoffice UI and is not supported on Umbraco 13. Nothing in the package itself changed.

### 1.2.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. The backoffice client's build toolchain was also brought up to date (Vite 6.4.6, with patched transitive dependencies), closing published npm security advisories; the shipped JavaScript is unchanged. No functional changes.

### 1.1.6 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 1.1.5 — 2026-08-27

The package icon is now the house-style one with an import glyph. The previous image was shared byte-for-byte with Schema2Yaml, so the two packages were indistinguishable on a search page.

### 1.1.4 — 2026-08-26

The NuGet listing now shows its screenshots. The images were in the repository but nothing referenced them, because the script that wires them looked only one directory deep and this plugin is nested under SplatDev.Umbraco.Plugins.Yaml.

### 1.1.3 — 2026-08-25

Documentation only, no code change. The README's Quick Start told you to call a registration method that does not exist in this package — following it produced a compile error on the first build. There is nothing to register: the package ships Umbraco composers and the `AddComposers()` already in the default `Program.cs` finds it. The Compatibility table also now shows the version actually being shipped instead of the one it was written at.

### 1.1.2 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.1.1 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.1.0 — 2026-08-23

The Umbraco Marketplace listing now carries this plugin's dashboard screenshot. The listing keeps its own screenshot list rather than reading the README, and this one was empty, so the entry showed no images at all.

### 1.0.42 — 2026-08-22
- The Status panel shows real state. The dashboard has always called `GET /umbraco/api/Yaml2Schema/Status`, but no controller existed, so the call 404'd on every load and the panel fell back to hardcoded text describing the plugin in general — it claimed an import runs on startup whether or not a YAML file was present, and never showed that one had. The endpoint now reports the configured path, whether an import is pending, and when the last one completed.

### 1.0.41 — 2026-08-22
- The backoffice dashboard now appears. Its assets lived under `wwwroot/App_Plugins/`, which is not a path Umbraco or the static-file middleware ever serves from — every request for the manifest and the bundle returned 404, so the dashboard was unreachable on any install.
- The plugin now embeds its `App_Plugins` in the assembly, serves them from there, and registers its own package manifest, matching every other plugin in this repo. It no longer depends on a `buildTransitive` copy step that silently does nothing when it fails.
- Added the `Umbraco.Cms.Web.Common` reference the Umbraco 17 target was missing.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
