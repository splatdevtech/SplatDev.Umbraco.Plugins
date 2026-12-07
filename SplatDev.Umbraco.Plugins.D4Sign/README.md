# D4Sign

D4Sign digital signature integration for Umbraco. Supports document upload, signer management, webhook processing, and a Lit 3 backoffice dashboard. Supports Umbraco 17 (net10.0).


<!-- screenshot:start -->

![D4Sign dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.D4Sign/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.D4Sign.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.D4Sign)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 17.x    | 10.0 | 1.3.2           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.D4Sign
```

## Quick Start

No registration call is needed. The package ships Umbraco composers, so the `AddComposers()` already in the default `Program.cs` picks the plugin up as soon as the package is referenced.

## Configuration

Add to `appsettings.json`:

```json
{
  "D4Sign": {
    "TokenAPI": "",
    "CryptKey": "",
    "BaseUrl": "https://sandbox.d4sign.com.br/api/v1"
  }
}
```

## Changelog

### 1.3.2 — 2026-12-07

Three fixes, found by running the plugin against a live D4Sign account:

- A signed contract is now reported as signed. The status check read D4Sign's answer as a single object when the API returns a list, so it failed on every call and answered "not signed". It also treated status 3 (*Aguardando Assinaturas*) as done; the finished status is 4 (*Finalizado*).
- Downloading a signed PDF returns the file. It used to send a GET, which D4Sign answers with an empty response, so the plugin returned a zero-byte PDF. It now requests the download link and fetches the PDF from it.
- The webhook accepts D4Sign's callbacks. D4Sign posts form-data with the document id in `uuid`; the endpoint only read JSON with `uuid_document`, so every callback was refused. It now reads both. `type_post` is `1` document finished, `2` e-mail not delivered, `3` cancelled, `4` one signer signed.

### 1.3.1 — 2026-12-04

The README no longer lists Umbraco 13. This package is for Umbraco 17 only: it has no Umbraco 13 backoffice UI and is not supported on Umbraco 13. Nothing in the package itself changed.

### 1.3.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 1.2.7 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 1.2.6 — 2026-08-26

The NuGet listing now shows the dashboard. It had no screenshot before, so the listing gave no picture of what the plugin looks like in the backoffice.

### 1.2.5 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 1.2.4 — 2026-08-25

Documentation only, no code change. The README's Quick Start told you to call a registration method that does not exist in this package — following it produced a compile error on the first build. There is nothing to register: the package ships Umbraco composers and the `AddComposers()` already in the default `Program.cs` finds it. The Compatibility table also now shows the version actually being shipped instead of the one it was written at.

### 1.2.3 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.2.2 — 2026-08-21
- A missing table is reported as a setup step instead of a 500 that reads like a broken integration.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
