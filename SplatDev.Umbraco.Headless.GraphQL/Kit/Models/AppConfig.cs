using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitAppConfig")]
public sealed record AppConfig(string? IosStoreUrl, string? AndroidStoreUrl, string? MinimumIosVersion, string? MinimumAndroidVersion, IReadOnlyList<string> FeatureFlags);
