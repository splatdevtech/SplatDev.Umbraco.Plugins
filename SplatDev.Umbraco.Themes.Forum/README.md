# SplatDev.Umbraco.Themes.Forum

<!-- screenshot:start -->
<!-- screenshot:end -->

Forum/community theme for Umbraco — thread list, post view, user profiles, categories.

> **Umbraco 13:** 2.x targets Umbraco 17 only. Umbraco 13 sites stay on 1.x: `dotnet add package SplatDev.Umbraco.Themes.Forum --version 1.1.0`.

## Package Info

| Property | Value |
|---|---|
| Package ID | `SplatDev.Umbraco.Themes.Forum` |
| Version | `2.0.0` |
| Targets | `net10.0` (Umbraco 17.8.2) |
| Depends on | `SplatDev.Umbraco.Themes.Base 2.0.0`, `SplatDev.Umbraco.Plugins.Yaml2Schema 1.2.2` |

## Features

- **Forum Root** — top-level home with category grid, announcements panel, recent activity sidebar, search bar
- **Forum Category / Subcategory** — thread list with pinned threads first, per-thread metadata, New Thread CTA
- **Forum Thread** — original post with author avatar sidebar, reply list, reply form, thread tools (subscribe, bookmark, report), attachment gallery
- **Forum User Profile** — avatar, member badge, bio, social links, stats (posts, reputation)
- **Announcements** — pinned, priority-sorted announcements
- **Member Badges** — New Member / Member / Regular / Trusted / Moderator / Admin with distinct accent colors
- **Post Statuses** — Open / Closed / Pinned / Archived
- **Responsive** — thread list collapses gracefully on mobile; post author sidebar stacks on small screens

## Document Types

| Alias | Description |
|---|---|
| `forumRoot` | Site root with forum settings, rules, contact |
| `forumCategory` | Discussion category with icon, color, moderators |
| `forumSubcategory` | Sub-group inside a category |
| `forumThread` | Individual discussion thread |
| `forumPage` | Static page (FAQ, About, etc.) |
| `forumAnnouncements` | Container for announcements |
| `forumAnnouncement` | Single announcement with priority and expiry |
| `forumUserProfile` | Public member profile |
| `forumRuleElement` | Element type for forum rules list |
| `moderatorElement` | Element type for moderator assignments |

## Schema Import

The composer `ForumThemeComposer` automatically:

1. Extracts the embedded `Config/umbraco.yml` to `{ContentRoot}/config/themes/forum/umbraco.yml` on first boot.
2. Runs the Yaml2Schema import (data types, document types, templates).
3. Creates a `.import.done` marker file to skip on subsequent boots.

## Templates

| Alias | View File |
|---|---|
| `ForumRoot` | `Views/ForumRoot.cshtml` |
| `ForumCategory` | `Views/ForumCategory.cshtml` |
| `ForumThread` | `Views/ForumThread.cshtml` |
| `ForumPage` | `Views/ForumPage.cshtml` |
| `ForumUserProfile` | `Views/ForumUserProfile.cshtml` |
| `ForumAnnouncements` | `Views/ForumAnnouncements.cshtml` |

## Stylesheet

`wwwroot/css/forum-theme.css` — serves from `/css/forum-theme.css`.  
Customise via CSS custom properties in `:root`:

```css
:root {
  --color-primary:   #4a90d9;
  --color-secondary: #6c757d;
  --font-heading:    "Segoe UI", system-ui, sans-serif;
  --font-body:       "Segoe UI", system-ui, sans-serif;
  --spacing-unit:    8px;
}
```

## Changelog

### 2.0.0 — 2026-12-11

Targets Umbraco 17 (net10.0) only; Umbraco 13 sites stay on 1.x.

### 1.1.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. No functional changes.

### 1.0.6 — 2026-10-28

Documentation only: the README now carries a bug-report link. No code changes.

### 1.0.5 — 2026-08-26

The Marketplace listing declared the category "Website Themes", which is not in the Marketplace's taxonomy, so the whole listing failed validation and the theme showed only its bare NuGet metadata. It is now "Themes & Starter Kits", and the listing carries its screenshots.

### 1.0.4 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 1.0.3 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.0.2 — 2026-08-24

This package now keeps a changelog. Earlier releases predate it and are not reconstructed here — consult the repository history for those. From this version on, every release records what changed for someone using it.

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
