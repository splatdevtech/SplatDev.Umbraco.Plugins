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
6. Auto-registration: `Composers/GraphQLComposer.cs` calls `GraphQLSetup.Register` (which calls `AddUHeadless` only when keys are set, see 7) and maps the endpoint through Umbraco's pipeline filter, so no `Program.cs` change is needed (upstream expects the host to call `AddUHeadless` and `MapUHeadless`). Settings come from `SplatDev:GraphQL` (`Configuration/GraphQLSettings.cs`).
7. Upstream is used only when both `ApiKey` and `Secret` are configured (`GraphQLSetup.Register`). Then `AddUHeadless` runs and `Configure` adds, via `AddQuery<T>()`, every concrete query class in `Defaults/ContentItems` (ContentAtRoot, ContentByContentType, ContentByGuid, ContentById, ContentByRoute, ContentByTag) and `Defaults/MediaItems` (MediaAtRoot, MediaByContentType, MediaByGuid, MediaById), each guarded by its own `[Authorize(Policy)]` (upstream's `AddDefaults` registers no query). No member queries are ever registered, and the `PropertyValuesMemberPicker` policy that `AddDefaults` adds is re-registered afterwards as a policy nothing satisfies, so a member picker's `members` field is always denied. Without credentials `AddUHeadless` is not called at all: `GraphQLSetup.AddKitOnlySchema` registers a plain HotChocolate server with the `Query` type and the kit fields, so upstream's type module, property types, authentication and policies are absent from that schema.
8. `Defaults/Members/MemberByUsernameQuery.cs`: added the `[GraphQLIgnore]` that every sibling query carries on `ApplyConfiguration`, which upstream omitted here. `GraphQLSetupTests.UpstreamGenericQueries_CarryAuthorizePolicy` found it.
9. Cost analysis: upstream's `AddUHeadless` turns cost enforcement off (`EnforceCostLimits = false`, `ApplyCostDefaults = false`). `GraphQLSetup.ConfigureExecutor`, registered after it, turns enforcement back on (cost defaults stay off, so upstream queries are not repriced), adds a root-field cap (`MaxRootFieldsRule`) and keeps the depth limit; the kit fields carry explicit `[Cost]`/`[ListSize]`.
