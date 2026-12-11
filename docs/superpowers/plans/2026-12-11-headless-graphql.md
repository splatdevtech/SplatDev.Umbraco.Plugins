# SplatDev.Umbraco.Headless.GraphQL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A GraphQL package, forked from Nikcio.UHeadless 10.1.0, that switches itself on when installed and serves the startup kits' typed, published-only content anonymously in English, Spanish and Portuguese.

**Architecture:** UHeadless's source is vendored under `Upstream/` with its namespace renamed. A new `Kit/` area adds one HotChocolate query extension (`KitQuery`) that reads published content through a small `IKitContentSource` seam, so resolvers and mappers are unit-tested without an Umbraco runtime. A composer registers everything and maps `/graphql`; UHeadless's generic queries are registered only when an API key and secret are configured, so anonymous callers can never reach them.

**Tech Stack:** .NET 10, Umbraco 17.8.2, HotChocolate 15.1.17, xUnit + Moq.

**Spec:** `docs/superpowers/specs/2026-12-10-umbraco-startup-kits-design.md` (section "GraphQL package"). This is plan 1 of 5; Base core, Corporate, Clinic and SaaS get their own plans afterwards, and consume the content-type contract this plan fixes in Task 2.

## Global Constraints

- Target `net10.0` only. `Umbraco.Cms.Web.Common` 17.8.2; `HotChocolate.AspNetCore` and `HotChocolate.AspNetCore.Authorization` 15.1.17; `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.x. Versions inline in the `.csproj` (the repo has no central package management).
- Folder = `.csproj` = `<PackageId>` = `<AssemblyName>` = root namespace = `SplatDev.Umbraco.Headless.GraphQL`. Tests: `SplatDev.Umbraco.Headless.GraphQL.Tests`.
- Both projects in `SplatDev.Core.sln`; `tools/check-solution-membership.sh` passes.
- Keep UHeadless's MIT `LICENSE` and copyright; `UPSTREAM.md` records tag `v10.1.0`, commit `3775ede0dd7f537ec5ec860fb774fd0035fde602`, and every local change.
- Anonymous queries return **published** content only, never preview, never members. Read-only: no mutations exposed anonymously.
- Languages: `en-US` (default), `es-ES`, `pt-BR`. Every kit field takes optional `culture`.
- README has `## Changelog` with a `### 1.0.0 — <date>` block above `## License`.
- `<Version>1.0.0</Version>`.

## Review Focus

1. **An anonymous caller asks for a generic query** (`contentByRoute`, `contentByContentType`) on a site with keys configured → refused with `AUTH_NOT_AUTHORIZED`, no data. With no keys configured the field does not exist in the schema. (Task 5 test + Task 6 live check.)
2. **A node that is saved but unpublished, or published in another language only** → absent from kit results for that culture. (Task 3 test via the source contract; Task 6 live check.)
3. **`culture: "fr-FR"` or another language the site doesn't have** → GraphQL error with code `UNKNOWN_CULTURE`, not an empty list that looks like "no data". (Task 3 test.)
4. **`first: 5000` or `first: -1`** → clamped to 1..100; `skip` < 0 → 0. (Task 4 test.)
5. **A course with no image, no start date, no price** → those fields `null`, the item still returned. (Task 2 test.)

---

### Task 1: Vendor UHeadless 10.1.0

**Files:**
- Create: `SplatDev.Umbraco.Headless.GraphQL/SplatDev.Umbraco.Headless.GraphQL.csproj`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Upstream/**` (copy of upstream `src/Nikcio.UHeadless/**/*.cs`, folder structure kept)
- Create: `SplatDev.Umbraco.Headless.GraphQL/LICENSE`, `UPSTREAM.md`
- Create: `SplatDev.Umbraco.Headless.GraphQL.Tests/SplatDev.Umbraco.Headless.GraphQL.Tests.csproj`
- Create: `SplatDev.Umbraco.Headless.GraphQL.Tests/Upstream/PropertyMapTests.cs`, `DependencyReflectorFactoryTests.cs` (copied)
- Modify: `SplatDev.Core.sln` (add both projects)

**Interfaces:**
- Produces: namespace `SplatDev.Umbraco.Headless.GraphQL` (was `Nikcio.UHeadless`); sub-namespaces unchanged otherwise (`….Defaults`, `….ContentItems`, …). Public API kept: `UHeadlessExtensions.AddUHeadless(IUmbracoBuilder, Action<UHeadlessOptions>?)`, `AddDefaults`, `AddAuth`, `AddQuery<T>`, `UHeadlessOptions`, `UHeadlessAuthorizationOptions`, `HotChocolateQueryObject`, `IGraphQLQuery`, `DefaultAuthenticationSchemes`.

- [ ] **Step 1:** Clone `https://github.com/nikcio/Nikcio.UHeadless` at tag `v10.1.0` into `$TMPDIR`; copy `src/Nikcio.UHeadless/**/*.cs` to `Upstream/` and the two unit-test files to the test project's `Upstream/`.
- [ ] **Step 2:** Replace `Nikcio.UHeadless` with `SplatDev.Umbraco.Headless.GraphQL` in every namespace and `using`. Keep `InternalsVisibleTo` pointing at the new test assembly. Rename the manifest name in `UHeadlessManifestFilter` to `SplatDev.Umbraco.Headless.GraphQL`. Leave `UHeadlessAuthorizationOptions.Issuer`/`Audience` defaults as they are (changing them would only break tokens, nothing gains).
- [ ] **Step 3:** Write `LICENSE` (upstream text verbatim, plus a line "Modifications © 2026 SplatDev Ltda, same licence") and `UPSTREAM.md` (tag, commit, date 2026-12-11, "Local changes" list — start with the namespace rename; later tasks append).
- [ ] **Step 4:** Add both projects to `SplatDev.Core.sln` (`dotnet sln add`).
- [ ] **Step 5: Verify**

Run: `dotnet test SplatDev.Umbraco.Headless.GraphQL.Tests -c Release`
Expected: the copied upstream tests pass (same count as upstream: PropertyMap + DependencyReflectorFactory).
Run: `bash tools/check-solution-membership.sh`
Expected: exit 0.

- [ ] **Step 6: Commit** — `feat(graphql): vendor Nikcio.UHeadless 10.1.0 as SplatDev.Umbraco.Headless.GraphQL`

---

### Task 2: Kit content contract, models and mappers

The kits' YAML (later plans) must use exactly these aliases. This task is pure C#; no Umbraco runtime.

**Files:**
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitContentTypes.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitNode.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/Models/{Course,CaseStudy,Article,PricingPlan,Testimonial,ChangelogEntry,AppConfig}.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitMapper.cs`
- Test: `SplatDev.Umbraco.Headless.GraphQL.Tests/Kit/KitMapperTests.cs`

**Interfaces:**
- Produces:
  - `public static class KitContentTypes` — document type aliases: `Course = "kitCourse"`, `CaseStudy = "kitCaseStudy"`, `Article = "kitArticle"`, `PricingPlan = "kitPricingPlan"`, `Testimonial = "kitTestimonial"`, `ChangelogEntry = "kitChangelogEntry"`, `AppConfig = "kitAppConfig"`; and nested `public static class Props` with every property alias below (camelCase, same as the model property name: `category`, `summary`, `image`, `startDate`, `durationHours`, `format`, `classSize`, `seatsLeft`, `enrolUrl`, `industry`, `publishDate`, `monthlyPrice`, `yearlyPrice`, `currency`, `features`, `isPopular`, `ctaText`, `ctaUrl`, `quote`, `authorName`, `authorRole`, `kind`, `photo`, `version`, `body`, `releaseDate`, `iosStoreUrl`, `androidStoreUrl`, `minimumIosVersion`, `minimumAndroidVersion`, `featureFlags`).
  - `public sealed record KitNode(Guid Key, string Name, string? Url, int SortOrder, IReadOnlyDictionary<string, object?> Values)` — values already converted for the requested culture; media values are absolute-path URL strings; multi-value text (`features`, `featureFlags`) is `IEnumerable<string>`.
  - Records (all non-key fields nullable unless stated):
    - `Course(Guid Key, string Name, string? Url, string? Category, string? Summary, string? ImageUrl, DateTime? StartDate, int? DurationHours, string? Format, int? ClassSize, int? SeatsLeft, string? EnrolUrl)`
    - `CaseStudy(Guid Key, string Name, string? Url, string? Industry, string? Summary, string? ImageUrl)`
    - `Article(Guid Key, string Name, string? Url, string? Summary, string? ImageUrl, DateTime? PublishDate)`
    - `PricingPlan(Guid Key, string Name, string? Description, decimal? MonthlyPrice, decimal? YearlyPrice, string? Currency, IReadOnlyList<string> Features, bool IsPopular, string? CtaText, string? CtaUrl, int SortOrder)`
    - `Testimonial(Guid Key, string Quote, string AuthorName, string? AuthorRole, string? Kind, string? PhotoUrl)`
    - `ChangelogEntry(Guid Key, string Version, string Title, string? Body, DateTime? ReleaseDate)`
    - `AppConfig(string? IosStoreUrl, string? AndroidStoreUrl, string? MinimumIosVersion, string? MinimumAndroidVersion, IReadOnlyList<string> FeatureFlags)`
  - `public static class KitMapper` with `ToCourse(KitNode)`, `ToCaseStudy`, `ToArticle`, `ToPricingPlan`, `ToTestimonial`, `ToChangelogEntry`, `ToAppConfig(KitNode)` — each returns the record; `Summary`/`Description` come from `summary`; `Name` from the node; `Testimonial.Quote` and `ChangelogEntry.Version`/`Title` fall back to `string.Empty`/node name when missing.

- [ ] **Step 1: Write the failing tests** (`KitMapperTests`)
  - `ToCourse_MapsEveryProperty`: node with all course values → every record field equal to the input.
  - `ToCourse_MissingOptionalValues_AreNull`: node with only `Name` → `ImageUrl`, `StartDate`, `ClassSize`, `SeatsLeft`, `EnrolUrl` all `null`, no exception. (Review Focus 5)
  - `ToCourse_WrongValueType_IsNull`: `classSize = "twelve"` → `ClassSize == null`.
  - `ToPricingPlan_NoFeatures_IsEmptyList`: → `Features` is empty, not null; `IsPopular == false` when absent.
  - `ToAppConfig_FeatureFlags`: `featureFlags = ["offline","push"]` → `FeatureFlags` equals that list.
  - `ToTestimonial_MissingQuote_IsEmptyString`.
- [ ] **Step 2: Run, expect FAIL** — `dotnet test SplatDev.Umbraco.Headless.GraphQL.Tests --filter KitMapperTests` → compile error (types missing).
- [ ] **Step 3: Implement** the types above. A private `T? Get<T>(KitNode, string alias)` returns `default` when the key is missing or the value is not convertible (`Convert.ChangeType` inside try/catch for numerics/dates; direct cast otherwise).
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `feat(graphql): kit content contract and mappers`

---

### Task 3: Content source and culture resolution

**Files:**
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/IKitContentSource.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/PublishedKitContentSource.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitCultureResolver.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/UnknownCultureException.cs`
- Test: `SplatDev.Umbraco.Headless.GraphQL.Tests/Kit/KitCultureResolverTests.cs`

**Interfaces:**
- Consumes: `KitNode`, `KitContentTypes` (Task 2).
- Produces:
  - `public interface IKitContentSource { IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture); IReadOnlyList<string> GetCultures(); string GetDefaultCulture(); }` — `GetNodes` returns only nodes **published in that culture** (invariant nodes count as published in every culture), ordered by tree sort order, never preview.
  - `public sealed class PublishedKitContentSource : IKitContentSource` — Umbraco implementation: root keys from `IDocumentNavigationQueryService.TryGetRootKeys`, `IPublishedContentCache.GetById(preview: false, key)`, `DescendantsOrSelf(navigation, IPublishedContentStatusFilteringService, culture)` filtered by content type alias and `IsPublished(culture)`; values via `IPublishedContent.Value(alias, culture)`, media pickers converted to `MediaWithCrops.MediaUrl()` strings. Languages from `ILanguageService.GetAllAsync()`. (Same traversal as upstream `ContentByContentTypeQuery`, preview hard-coded to `false`.) Verified live in Task 6, not unit-tested.
  - `public sealed class KitCultureResolver(IKitContentSource source, IVariationContextAccessor accessor)` with `string Resolve(string? requested)`: requested non-null → returned if in `GetCultures()` (case-insensitive, returned in the site's casing), else throws `UnknownCultureException(requested)`; null → `accessor.VariationContext?.Culture` if it is a site culture, else `GetDefaultCulture()`.
  - `public sealed class UnknownCultureException(string culture) : Exception` — message `Unknown culture '{culture}'.`

- [ ] **Step 1: Write the failing tests** (`KitCultureResolverTests`, `Mock<IKitContentSource>` returning cultures `["en-US","es-ES","pt-BR"]`, default `"en-US"`)
  - `Resolve_ExplicitSiteCulture_ReturnsIt` — `"pt-BR"` → `"pt-BR"`.
  - `Resolve_IsCaseInsensitive` — `"PT-br"` → `"pt-BR"`.
  - `Resolve_UnknownCulture_Throws` — `"fr-FR"` → `UnknownCultureException`. (Review Focus 3)
  - `Resolve_Null_UsesRequestCulture` — accessor culture `"es-ES"` → `"es-ES"`.
  - `Resolve_Null_RequestCultureNotOnSite_UsesDefault` — accessor `"de-DE"` → `"en-US"`.
  - `Resolve_Null_NoVariationContext_UsesDefault`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the three types and `PublishedKitContentSource`.
- [ ] **Step 4: Run, expect PASS**; `dotnet build SplatDev.Umbraco.Headless.GraphQL -c Release` clean.
- [ ] **Step 5: Commit** — `feat(graphql): published-only kit content source and culture resolution`

---

### Task 4: `KitQuery` — the anonymous kit fields

**Files:**
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitQuery.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Kit/KitErrorFilter.cs`
- Test: `SplatDev.Umbraco.Headless.GraphQL.Tests/Kit/KitQueryTests.cs`
- Test helper: `SplatDev.Umbraco.Headless.GraphQL.Tests/Kit/KitSchema.cs` — builds an executor: `new ServiceCollection().AddSingleton<IKitContentSource>(fake).AddSingleton(Mock.Of<IVariationContextAccessor>()).AddScoped<KitCultureResolver>().AddGraphQLServer().AddQueryType<HotChocolateQueryObject>().AddTypeExtension<KitQuery>().AddErrorFilter<KitErrorFilter>()…BuildRequestExecutorAsync()`.

**Interfaces:**
- Consumes: Tasks 2–3.
- Produces: `[ExtendObjectType(typeof(HotChocolateQueryObject))] public class KitQuery : IGraphQLQuery` (no `[Authorize]` on any field; `ApplyConfiguration` registers `KitCultureResolver` scoped and `IKitContentSource` → `PublishedKitContentSource` scoped). GraphQL fields (names exact; `culture: String` optional on all):
  - `courses(category: String, first: Int = 20, skip: Int = 0): [Course!]!`
  - `caseStudies(industry: String, first: Int = 20, skip: Int = 0): [CaseStudy!]!`
  - `articles(first: Int = 10, skip: Int = 0): [Article!]!` — ordered by `publishDate` descending, nulls last.
  - `pricingPlans: [PricingPlan!]!` — ordered by `SortOrder`.
  - `testimonials(kind: String, first: Int = 20): [Testimonial!]!`
  - `changelog(first: Int = 20, skip: Int = 0): [ChangelogEntry!]!` — ordered by `releaseDate` descending.
  - `appConfig: AppConfig` — first `kitAppConfig` node, `null` when none.
  - Filters (`category`, `industry`, `kind`) compare case-insensitively; null = no filter. `first` clamped to 1..100, `skip` to ≥ 0.
  - `KitErrorFilter : IErrorFilter` maps `UnknownCultureException` to an error with code `UNKNOWN_CULTURE` and the exception message.

- [ ] **Step 1: Write the failing tests** (`KitQueryTests`, fake source holding 3 courses in two categories for `en-US`, 1 for `pt-BR`)
  - `Courses_FiltersByCategory_CaseInsensitive` — `courses(category:"injectables")` returns exactly the two injectables, in sort order.
  - `Courses_UsesRequestedCulture` — `courses(culture:"pt-BR")` returns the one pt-BR course.
  - `Courses_UnknownCulture_ReturnsUnknownCultureError` — result has an error with `extensions.code == "UNKNOWN_CULTURE"` and `data` null for the field. (Review Focus 3)
  - `Courses_FirstAbove100_IsClamped` — source with 150 nodes, `first:5000` → 100 items. `first:-1` → 1 item; `skip:-5` → starts at the first. (Review Focus 4)
  - `Articles_NewestFirst_NullDatesLast`.
  - `PricingPlans_OrderedBySortOrder`.
  - `AppConfig_NoNode_IsNull`.
  - `KitFields_HaveNoAuthorizeDirective` — reflection over `KitQuery` public methods: none carries `HotChocolate.Authorization.AuthorizeAttribute`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** `KitQuery` (each resolver: `resolver.Resolve(culture)` → `source.GetNodes(alias, c)` → filter → order → skip/take → `KitMapper`) and `KitErrorFilter`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** — `feat(graphql): anonymous kit query fields`

---

### Task 5: Auto-registration, settings and access rules

**Files:**
- Create: `SplatDev.Umbraco.Headless.GraphQL/Configuration/GraphQLSettings.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Configuration/GraphQLSetup.cs`
- Create: `SplatDev.Umbraco.Headless.GraphQL/Composers/GraphQLComposer.cs`
- Test: `SplatDev.Umbraco.Headless.GraphQL.Tests/Configuration/GraphQLSetupTests.cs`

**Interfaces:**
- Consumes: `UHeadlessExtensions.AddUHeadless/AddDefaults/AddAuth/AddQuery<KitQuery>` (Task 1), `KitQuery` (Task 4).
- Produces:
  - `public sealed class GraphQLSettings` bound from section `SplatDev:GraphQL`: `bool Enabled = true`, `string Path = "/graphql"`, `string? ApiKey`, `string? Secret`, `bool EnableIde = false`, `int MaxDepth = 10`.
  - `public static class GraphQLSetup` with `bool HasCredentials(GraphQLSettings s)` (both `ApiKey` and `Secret` non-empty; `Secret` must be ≥ 32 chars or it throws `InvalidOperationException("SplatDev:GraphQL:Secret must be at least 32 characters.")`) and `void Configure(UHeadlessOptions o, GraphQLSettings s)`:
    - no credentials → `o.DisableAuthorization = true`, `o.AddQuery<KitQuery>()` only (generic queries never registered).
    - credentials → `o.AddAuth(new UHeadlessAuthorizationOptions { ApiKey = s.ApiKey, Secret = s.Secret }).AddDefaults().AddQuery<KitQuery>()`.
    - both → `o.RequestExecutorBuilder.AddMaxExecutionDepthRule(s.MaxDepth).AddErrorFilter<KitErrorFilter>()`; `ModifyRequestOptions(r => r.IncludeExceptionDetails = false)`.
  - `public sealed class GraphQLComposer : IComposer` — binds settings; if `Enabled`, calls `builder.AddUHeadless(o => GraphQLSetup.Configure(o, settings))` and registers an `UmbracoPipelineFilter("SplatDevGraphQL")` whose `Endpoints` maps `MapGraphQL(settings.Path)` (with `.WithOptions(new GraphQLServerOptions { Tool = { Enable = settings.EnableIde } })`); when credentials exist, the endpoint gets the same `RequireAuthorization` policy upstream `MapUHeadless` applies (schemes `UHeadless` + `UHeadlessApiKey`, `AlwaysAllowAuthoriaztionRequirement`) so anonymous requests pass the endpoint and are judged per field.
  - Append to `UPSTREAM.md` "Local changes": auto-registration composer; generic queries only with credentials.

- [ ] **Step 1: Write the failing tests** (`GraphQLSetupTests`)
  - `HasCredentials_FalseWhenEitherMissing` / `True_WhenBoth`.
  - `HasCredentials_ShortSecret_Throws`.
  - `NoCredentials_SchemaHasKitFieldsButNoGenericFields` — build a schema the way `Configure` does without credentials (fake `IUmbracoBuilder` via `Mock<IUmbracoBuilder>` exposing a real `ServiceCollection`); assert `Query` has `courses` and lacks `contentByRoute`, `contentByContentType`, `contentById`. (Review Focus 1)
  - `WithCredentials_GenericFieldsCarryAuthorizePolicy` — reflection: every public resolver on the upstream `Defaults.ContentItems/MediaItems/Members` query classes has `[Authorize(Policy = …)]`. Guards against a future upstream merge dropping one. (Review Focus 1)
  - `DepthAboveMax_IsRejected` — executor from `Configure` (no credentials, `MaxDepth = 3`) running a 4-level introspection query returns an error, no data.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** If the `Mock<IUmbracoBuilder>` route proves impractical for the schema test, extract the executor wiring into `GraphQLSetup.ConfigureExecutor(IRequestExecutorBuilder, GraphQLSettings)` and test that; keep the decision on "generic queries only with credentials" inside `Configure`.
- [ ] **Step 4: Run, expect PASS**; full test project green.
- [ ] **Step 5: Commit** — `feat(graphql): self-registering endpoint with key-gated generic queries`

---

### Task 6: Install in the Umbraco 17 baseline, document, verify live

**Files:**
- Modify: `test-environments/Umbraco17.Baseline/Umbraco17.Baseline.csproj` (ProjectReference)
- Modify: `test-environments/Umbraco17.Baseline/appsettings.json` (`SplatDev:GraphQL` with `EnableIde: true`, no keys)
- Create: `SplatDev.Umbraco.Headless.GraphQL/README.md`, `umbraco-marketplace.json`, `icon.png` (copy Themes.Base's)
- Create: `tools/graphql-smoke.sh` — curl checks below, exits non-zero on any failure

**Interfaces:**
- Consumes: everything above.
- Produces: `tools/graphql-smoke.sh <baseUrl> [apiKey]` reused by the kit plans.

- [ ] **Step 1:** Reference the package from the baseline; build it (`dotnet build test-environments/Umbraco17.Baseline -c Release`). In the backoffice, create doc type `kitCourse` with `category` (text) and `summary` (text), vary by culture; add languages `es-ES` and `pt-BR`; create three course nodes: one published in en-US and pt-BR, one published en-US only, one saved but unpublished. (Temporary fixture; the Clinic plan replaces it with YAML. Record the steps in the script's header comment.)
- [ ] **Step 2: Live checks** — write `tools/graphql-smoke.sh` and run it against the baseline (`tools/capture-dashboards/run-baseline.sh 17` pattern: start, check, stop in one command):
  - `{ courses { name } }` → 2 names (en-US), unpublished absent. (Review Focus 2)
  - `{ courses(culture:"pt-BR") { name } }` → 1 name. (Review Focus 2)
  - `{ courses(culture:"fr-FR") { name } }` → `UNKNOWN_CULTURE`.
  - `{ contentByRoute(route:"/") { url } }` → schema error "field does not exist" (no keys).
  - Restart with `ApiKey`/`Secret` set: same `contentByRoute` anonymous → `AUTH_NOT_AUTHORIZED`; with `X-UHeadless-Api-Key` header → token mutation available per upstream docs. (Review Focus 1)
  - `GET /graphql` in a browser shows the IDE only when `EnableIde` is true.
- [ ] **Step 3:** README: what it is, install (`dotnet add package`), settings table (`SplatDev:GraphQL:*`), the anonymous field list with one example query each, the access rules (published only; generic queries need keys), credits to Nikcio.UHeadless (MIT), `## Changelog` → `### 1.0.0 — 2026-12-xx`, `## License`. Marketplace JSON modelled on `SplatDev.Umbraco.Themes.Base/umbraco-marketplace.json`.
- [ ] **Step 4: Verify** — `dotnet test SplatDev.Core.sln -c Release --filter "Category!=Integration&Category!=InDevelopment"` green; `bash tools/check-solution-membership.sh` exit 0; `dotnet pack SplatDev.Umbraco.Headless.GraphQL -c Release` produces `SplatDev.Umbraco.Headless.GraphQL.1.0.0.nupkg` containing `LICENSE`.
- [ ] **Step 5: Commit** — `feat(graphql): baseline install, smoke script and README`

---

## Deferred (decided, not in this plan)

- Persisted queries: an optional speed-up per the spec's calls; add when a kit's client has a stable query set (Base core plan).
- Plans 2–5: Base Lit core (`gql.ts` consumes the field names above), Corporate 2.0, Clinic 1.0, SaaS 1.0.
