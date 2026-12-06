# DictionaryManager

Dictionary import/export/CRUD manager for Umbraco — full rewrite of the Umbraco 8 plugin using ILocalizationService. Supports Umbraco 13 (net8.0) and Umbraco 17 (net10.0).


<!-- screenshot:start -->

![DictionaryManager dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.DictionaryManager/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.DictionaryManager.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.DictionaryManager)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 13.x    | 8.0  | 2.3.2           |
| 17.x    | 10.0 | 2.3.2           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.DictionaryManager
```

## Quick Start

No registration call is needed. The package ships Umbraco composers, so the `AddComposers()` already in the default `Program.cs` picks the plugin up as soon as the package is referenced.

## Changelog

### 2.3.2 — 2026-12-06

The "Add item" form now shows a translation field for each of the site's languages even when the site has no dictionary items yet. The language columns used to come only from existing items, so on a new site there was no way to enter a translation. Fixed on Umbraco 13 and 17.

Removed the "Dictionary Import & Export" property editor (alias `dictionaryManager`). It was an Umbraco 8 leftover: it appeared in the Umbraco 13 data type picker, but the server code it called no longer exists, so it could neither load nor import anything. Import and export are on the Dictionary Manager dashboard. On an upgraded Umbraco 13 site the first build deletes the old `App_Plugins/DictionarySettingsSurface` folder, which the package had copied in. A data type that still uses the alias shows Umbraco's "missing editor" placeholder; delete it or switch it to another editor.

### 2.3.1 — 2026-12-04

The Umbraco 13 dashboard could not load or save anything. It called its API under `/umbraco/api/`, where Umbraco 13 does not read the backoffice login, so every request arrived anonymous and answered 401. The API now also answers under `/umbraco/backoffice/api/` on Umbraco 13, and the dashboard calls it there. Umbraco 17 is unchanged.

### 2.3.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 2.2.7 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 2.2.6 — 2026-08-26

The NuGet listing now shows the dashboard. It had no screenshot before, so the listing gave no picture of what the plugin looks like in the backoffice.

### 2.2.5 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 2.2.4 — 2026-08-25

Documentation only, no code change. The README's Quick Start told you to call a registration method that does not exist in this package — following it produced a compile error on the first build. There is nothing to register: the package ships Umbraco composers and the `AddComposers()` already in the default `Program.cs` finds it. The Compatibility table also now shows the version actually being shipped instead of the one it was written at.

### 2.2.3 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 2.2.2 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.2.1 — 2026-08-21
- The dashboard actually works. It made no requests at all — a Save button that set a flag for three seconds, and on Umbraco 13 a save() carrying a "TODO: implement save via API" comment that reported "Settings saved successfully" having saved nothing.
- List every dictionary item with a column per language, edit a translation in place, add and delete items, and import or export the whole set as JSON with an overwrite option.
- A failed load now says so instead of showing an empty list.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
