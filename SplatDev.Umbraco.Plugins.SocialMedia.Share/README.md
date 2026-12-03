# SocialMedia.Share

Umbraco social sharing buttons plugin — generate share URLs for Facebook, Twitter, LinkedIn, WhatsApp, and Email with configurable display options.


<!-- screenshot:start -->

![SocialMedia.Share dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.SocialMedia.Share/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.SocialMedia.Share.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.SocialMedia.Share)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 13.x    | 8.0  | 2.3.0           |
| 17.x    | 10.0 | 2.3.0           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.SocialMedia.Share
```

## Quick Start

The plugin auto-registers via `ShareComposer`. Inject `IShareService` or call the API directly.

## Configuration

Add to `appsettings.json`:

```json
{
  "SocialMedia": {
    "Share": {
      "EnabledPlatforms": ["Facebook", "Twitter", "LinkedIn", "WhatsApp", "Email"],
      "ShowLabels": true
    }
  }
}
```

Supported platforms: `Facebook`, `Twitter`, `LinkedIn`, `WhatsApp`, `Email`.

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/umbraco/api/ShareApi/GetShareLinks?pageUrl=&pageTitle=` | Returns share URLs for enabled platforms |

## Usage

```javascript
// Fetch share links from API
fetch('/umbraco/api/ShareApi/GetShareLinks?pageUrl=' + encodeURIComponent(location.href) + '&pageTitle=' + encodeURIComponent(document.title))
    .then(r => r.json())
    .then(links => {
        // Render share buttons using the returned URLs
        links.forEach(platform => { /* render share button */ });
    });
```

## Known Limitations

- Only generates share URLs — does not perform actual posting or track share analytics
- No built-in front-end rendering; consumers must call the API and render buttons themselves
- Default platforms are hardcoded as Facebook, Twitter, LinkedIn, WhatsApp, Email if no config section is provided

## Changelog

### 2.3.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 2.2.3 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 2.2.2 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 2.2.1 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.2.0 — 2026-08-23

The Umbraco Marketplace listing now carries this plugin's screenshots. The listing keeps its own screenshot list rather than reading the README, and this one was empty — so the entry showed no images at all.

### 2.1.4 — 2026-08-21
- README now shows a screenshot of the dashboard.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
