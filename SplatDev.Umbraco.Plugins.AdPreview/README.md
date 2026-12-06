# AdPreview

AdPreview is an Umbraco property editor for building a small image advertisement and seeing its final presentation while editing content. It preserves the original `AdPreview` property-editor alias and JSON fields (`img`, `title`, `description`, `url`, `tooltip`, `referrer`, `css`, `overlay`) used by the v7/v8 package.


<!-- screenshot:start -->

![AdPreview dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.AdPreview/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

## Install

Install `SplatDev.Umbraco.Plugins.AdPreview` into an Umbraco 17 site.

Create a property using the **Ad Preview** property editor schema. Edit the ad inline, save it, and publish the content as usual. The editor currently accepts an image URL; a future iteration can add the native media picker without changing the stored contract.

## Value

The persisted value is JSON with the stable original field names. `overlay` controls whether title and description are rendered over the image. Preview links open in a new tab when `url` is provided.

## Changelog

### 1.1.1 — 2026-12-04

The README no longer lists Umbraco 13. This package is for Umbraco 17 only: it has no Umbraco 13 backoffice UI and is not supported on Umbraco 13. Nothing in the package itself changed.

### 1.1.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. The backoffice client's build toolchain was also brought up to date (Vite 6.4.6, with patched transitive dependencies), closing published npm security advisories; the shipped JavaScript is unchanged. No functional changes.

### 1.0.5 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 1.0.4 — 2026-08-27

Adds the umbraco-marketplace tag. Without it the package never appears on the Umbraco Marketplace at all, however complete its listing is - and this was the only package in the estate with a marketplace manifest and backoffice assets that was missing the tag.

### 1.0.3 — 2026-08-27

The NuGet listing now shows the property editor, with a sample ad in it. Verified against a real install: a data type bound to this editor, a document type using it and a document all create successfully, which was not possible before 1.0.2 registered the editor server-side.

### 1.0.2 — 2026-08-27

The property editor can now actually be used. Its alias was declared only in umbraco-package.json, with no server-side counterpart, so creating a data type with it failed and it could never be attached to a document type - the package shipped an editor nothing could reach. Umbraco 17 only: the package ships no AngularJS view for Umbraco 13.

### 1.0.1 — 2026-08-26

The package icon was a 795x447 banner, so the Umbraco Marketplace - which renders icons at 64x64 - letterboxed it against every other card. It is now a 128x128 icon in the same house style as the rest of the SplatDev packages.

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

## License

MIT

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
