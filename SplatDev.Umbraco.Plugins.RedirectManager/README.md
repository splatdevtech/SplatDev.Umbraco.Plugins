# RedirectManager

Umbraco redirect manager plugin — CRUD for URL redirects with a backoffice dashboard, NPoco-backed persistence, pattern-based redirects, and a front-end 301 fallback handler. Supports Umbraco 13 (net8.0) and Umbraco 17 (net10.0).


<!-- screenshot:start -->

![RedirectManager dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.RedirectManager/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.RedirectManager.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.RedirectManager)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 13.x    | 8.0  | 2.2.1           |
| 17.x    | 10.0 | 2.2.1           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.RedirectManager
```

## Quick Start

No registration call is needed. The package ships Umbraco composers, so the `AddComposers()` already in the default `Program.cs` picks the plugin up as soon as the package is referenced.

On first startup, the plugin runs a migration creating the `redirectUrls` table.

## Configuration

Add to `appsettings.json`:

```json
{
  "RedirectManager": {
    "BasePath": "/quotes",
    "ValidateParameters": true,
    "RateLimitPermit": 100,
    "RateLimitWindowSeconds": 60
  }
}
```

| Key | Default | Description |
|-----|---------|-------------|
| `BasePath` | `/quotes` | Base path for regex/pattern matching |
| `ValidateParameters` | `true` | Whether to validate incoming URL parameters |
| `RateLimitPermit` | `100` | Max redirects per rate-limit window |
| `RateLimitWindowSeconds` | `60` | Rate-limit window duration |

## Usage

### Backoffice API

The `RedirectManagerController` exposes a REST API at `/umbraco/backoffice/api/RedirectManager/`:

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `GetAll` | List all redirect URLs |
| `GET` | `Get?id=` | Get single redirect by ID |
| `POST` | `Post` | Create a new redirect |
| `PUT` | `Put` | Update an existing redirect |
| `DELETE` | `Delete?id=` | Delete by ID |
| `DELETE` | `DeleteAll` | Remove all redirects |

### Programmatic Usage

```csharp
using SplatDev.Umbraco.Plugins.RedirectManager.Models;
using SplatDev.Umbraco.Plugins.RedirectManager.Repositories;

var repo = new RedirectUrlsRepository(dbFactory);

// Add a redirect
repo.AddRedirectionUrl(new RedirectUrl
{
    Url = "/old-blog/2023/post-slug",
    RedirectToUrl = "/blog/post-slug",
    CreatedOn = DateTime.UtcNow
});

// Look up a redirect
var match = repo.GetRedirectionUrl("/old-blog/2023/post-slug");
// → RedirectUrl { Url = "/old-blog/2023/post-slug", RedirectToUrl = "/blog/post-slug" }
```

### Front-End Fallback

The `FrontEndRedirectionController` provides a "last resort" check — call it from your 404 handler:

```csharp
_fallbackRedirect.LastResortCheckIfUrlHasRedirect(
    requestedUrl: "/old-page/",
    response: HttpContext.Response
);
// Issues 301 redirect if a matching entry exists, does nothing otherwise.
```

### Pattern-Based Redirects

The `RegexRedirectComposer` + `PatternUrlRedirector` handle bulk redirects via regex patterns:

```csharp
// Config-based pattern matching
// e.g. "/quotes/by-id/{id}" → "/products/{id}"
```

## Architecture

| Component | Role |
|-----------|------|
| `RedirectUrl` (NPoco entity) | `redirectUrls` table — Url, RedirectToUrl, CreatedOn |
| `RedirectUrlsRepository` | CRUD + lookup by exact URL match |
| `RedirectManagerController` | Backoffice REST API (auth-gated) |
| `FrontEndRedirectionController` | 301 fallback from 404 handler |
| `RegexRedirectComposer` | Pattern-based redirect pipeline |
| `RedirectConfiguration` | Rate limiting and path configuration |

## Changelog

### 2.2.1 — 2026-12-04

On Umbraco 13 the redirect API was mapped at the site root — `/all`, `/create`, `/update`, `/{id}` — which took over any page at those addresses. It is now under `/umbraco/backoffice/api/redirectmanager/`.

### 2.2.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. The backoffice client's build toolchain was also brought up to date (Vite 6.4.6, with patched transitive dependencies), closing published npm security advisories; the shipped JavaScript is unchanged. No functional changes.

### 2.1.12 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 2.1.11 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 2.1.10 — 2026-08-25

Documentation only, no code change. The README's Quick Start told you to call a registration method that does not exist in this package — following it produced a compile error on the first build. There is nothing to register: the package ships Umbraco composers and the `AddComposers()` already in the default `Program.cs` finds it. The Compatibility table also now shows the version actually being shipped instead of the one it was written at.

### 2.1.9 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.1.8 — 2026-08-22
- The dashboard can reach its API on Umbraco 17. Umbraco 13 routed the controller by convention at `/umbraco/backoffice/api/RedirectManager/…`; Umbraco 17 does not route its management controllers that way, so nothing was mapped and every call 404'd. The controller now declares an explicit route on the Umbraco 17 target, and the dashboard calls it. Umbraco 13 keeps the URL its AngularJS bundle already uses.

### 2.1.7 — 2026-08-21
- A failed request now says so in the dashboard. Previously the dashboard kept its previous (usually empty) state, so a refused or failed call looked identical to having no data.

### 2.1.6 — 2026-08-21
- Dashboard now sends the backoffice token with its API calls. On Umbraco 17 those calls were arriving unauthenticated and coming back 401, which the dashboard rendered as an empty state rather than an error.
- A failed request now raises a notification instead of leaving the dashboard looking like there is simply no data.

## License

MIT © [SplatDev](https://github.com/splatdevtech)

---

[Feedback](mailto:feedback@splatdev.com)

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
