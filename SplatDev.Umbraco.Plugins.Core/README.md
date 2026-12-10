# UmbracoCms.Plugins

<!-- screenshot:start -->
<!-- screenshot:end -->

Base/shared constants library for UmbracoCms plugin development.

## What it provides

Static constant classes grouped under the `UmbracoCms.Plugins` namespace, all as nested classes of the `Default` partial class:

- **Icons** - Umbraco back-office icon name constants
- **Colors** - Color alias constants used across Umbraco UI
- **DataTypes** - Umbraco built-in data type GUID constants
- **Permissions** - Umbraco user permission/action constants
- **Formats** - Common format string constants (date, number, etc.)
- **MediaTypes** - Umbraco media type alias constants

## Target frameworks

| Framework | Umbraco version |
|-----------|----------------|
| net10.0   | Umbraco 17     |

## NuGet

Package ID: `UmbracoCms.Plugins`

```shell
dotnet add package UmbracoCms.Plugins
```

## Architecture

This is a **headless library** — no backoffice dashboard, property editors, or UI components. It operates purely as a shared constants/helpers package registered via DI composition.


## Architecture

This is a **headless library** — no backoffice dashboard, property editors, or UI components. It operates purely as a shared constants/helpers package registered via DI composition.

## Changelog

### 2.0.7 — 2026-12-10

No longer tagged for the Umbraco Marketplace. This is a shared constants library that other SplatDev plugins build on, not something to install on its own, and the Marketplace lists only packages that depend on Umbraco itself, so the tag never produced a listing. Nothing in the package changed.

### 2.0.6 — 2026-12-04

The README no longer lists Umbraco 13. This package is for Umbraco 17 only and is not supported on Umbraco 13. Nothing in the package itself changed.

### 2.0.5 — 2026-10-28

Documentation only: the README now carries a bug-report link. No code changes.

### 2.0.4 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 2.0.3 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.0.2 — 2026-08-24

This package now keeps a changelog. Earlier releases predate it and are not reconstructed here — consult the repository history for those. From this version on, every release records what changed for someone using it.

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
