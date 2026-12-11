namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

public sealed class UnknownCultureException(string culture) : Exception($"Unknown culture '{culture}'.");
