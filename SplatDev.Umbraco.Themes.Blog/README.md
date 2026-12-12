# SplatDev.Umbraco.Themes.Blog

<!-- screenshot:start -->
<!-- screenshot:end -->

Blog theme for Umbraco CMS. Provides a complete blogging experience: post listing with pagination, individual post pages with author bio, comment section, related posts, category/tag archive, and a configurable sidebar.

> **Umbraco 13:** 2.x targets Umbraco 17 only. Umbraco 13 sites stay on 1.x: `dotnet add package SplatDev.Umbraco.Themes.Blog --version 1.1.0`.

## Requirements

- Umbraco CMS 17.x (net10.0)
- SplatDev.Umbraco.Themes.Base 2.0.0
- SplatDev.Umbraco.Plugins.Yaml2Schema 1.2.2

## Installation

Install via NuGet:

```
dotnet add package SplatDev.Umbraco.Themes.Blog
```

The `BlogThemeComposer` runs automatically on first application start. It:

1. Extracts the embedded `Config/umbraco.yml` to `{ContentRoot}/config/themes/blog/umbraco.yml`
2. Creates all required data types, document types, and templates
3. Writes a `.done` file so the install step is skipped on subsequent starts

## Document Types

| Alias          | Description                                      |
|----------------|--------------------------------------------------|
| `blogRoot`          | Root node (allowAsRoot). Blog-wide settings.     |
| `blogListing`       | Listing page with pagination and sidebar config. |
| `blogPost`          | Individual post with content, author, metadata.  |
| `blogCategory`      | Category archive page.                           |
| `blogTag`           | Tag archive page.                                |
| `blogAuthor`        | Author profile page.                             |
| `commentElement`    | Element type for post comments.                  |
| `relatedPostElement`| Element type for related posts block.            |

## Templates

| Template       | View File             |
|----------------|-----------------------|
| BlogListing    | Views/BlogListing.cshtml |
| BlogPost       | Views/BlogPost.cshtml    |
| BlogCategory   | Views/BlogCategory.cshtml|
| BlogTag        | Views/BlogTag.cshtml     |
| BlogAuthor     | Views/BlogAuthor.cshtml  |

## CSS

Include `wwwroot/css/blog-theme.css` in your layout. Custom properties are declared on `:root` and can be overridden to match your brand:

```css
:root {
  --blog-color-primary: #2563eb;
  --blog-font-serif: Georgia, serif;
  --blog-content-width: 720px;
}
```

## Content Tree Example

```
Blog Root (blogRoot)
└── All Posts (blogListing)
    ├── My First Post (blogPost)
    ├── Categories (blogCategory)
    │   ├── Technology
    │   └── Design
    ├── Tags (blogTag)
    │   ├── umbraco
    │   └── dotnet
    └── Authors (blogAuthor)
        └── Jane Doe
```

## Changelog

### 2.0.0 — 2026-12-11

Targets Umbraco 17 (net10.0) only; Umbraco 13 sites stay on 1.x.

### 1.1.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 1.0.7 — 2026-10-28

Documentation only: the README now carries a bug-report link. No code changes.

### 1.0.6 — 2026-08-26

The Marketplace listing declared the category "Website Themes", which is not in the Marketplace's taxonomy, so the whole listing failed validation and the theme showed only its bare NuGet metadata. It is now "Themes & Starter Kits", and the listing carries its screenshots.

### 1.0.5 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.0.4 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.0.2 — 2026-08-22
- This package's README now reaches NuGet. The publish workflow discovered packages by a list of name patterns, and this one matched none of them, so it was never built or pushed by CI — the version on NuGet was placed there by hand before the README was wired up, and no release could refresh it. Discovery is now by prefix, so the package ships whenever the repo is tagged.

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
