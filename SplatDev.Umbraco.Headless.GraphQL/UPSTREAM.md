# Upstream

This package is a fork of [Nikcio.UHeadless](https://github.com/nikcio/Nikcio.UHeadless) (MIT).

- Tag: `v10.1.0`
- Commit: `3775ede0dd7f537ec5ec860fb774fd0035fde602`
- Vendored: 2026-12-11
- Source: `src/Nikcio.UHeadless/**/*.cs` into `Upstream/` (folder structure kept); unit tests `PropertyMapTests.cs` and `DependencyReflectorFactoryTests.cs` into `SplatDev.Umbraco.Headless.GraphQL.Tests/Upstream/`.

## Local changes

1. Namespace rename `Nikcio.UHeadless` to `SplatDev.Umbraco.Headless.GraphQL` in every namespace and `using` (test namespace `Nikcio.UHeadless.UnitTests` to `SplatDev.Umbraco.Headless.GraphQL.Tests`). The manifest name in the (currently commented-out) `UHeadlessManifestFilter` follows. `UHeadlessAuthorizationOptions.Issuer` and `Audience` defaults deliberately remain `Nikcio.UHeadless`, so existing tokens keep validating.
2. Project file rewritten for this monorepo: net10.0 only, package versions inline (no central package management), `InternalsVisibleTo` points at `SplatDev.Umbraco.Headless.GraphQL.Tests`.
3. `Defaults/Properties/BlockGrid.cs` and `BlockList.cs`: in-body `Umbraco.Cms.*` type references became `global::Umbraco.Cms.*`, because inside the new `SplatDev.Umbraco.*` namespace a bare `Umbraco.` resolves to `SplatDev.Umbraco`.
4. Test project keeps upstream's NSubstitute and uses the repo's xunit 2.x runner instead of xunit.v3 / Microsoft Testing Platform.
5. Upstream's `Directory.Packages.props`, README, logo and non-test projects (integration tests, legacy models) are not vendored.
