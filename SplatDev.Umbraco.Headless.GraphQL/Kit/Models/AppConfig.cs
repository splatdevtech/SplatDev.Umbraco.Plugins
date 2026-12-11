namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record AppConfig(string? IosStoreUrl, string? AndroidStoreUrl, string? MinimumIosVersion, string? MinimumAndroidVersion, IReadOnlyList<string> FeatureFlags);
