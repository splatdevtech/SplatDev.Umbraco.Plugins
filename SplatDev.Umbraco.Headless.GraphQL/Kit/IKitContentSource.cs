namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>Read side of the kit: published content only, never preview.</summary>
public interface IKitContentSource
{
    /// <summary>
    /// Nodes of the content type that are published in <paramref name="culture"/>, in tree sort order.
    /// Invariant nodes count as published in every culture.
    /// </summary>
    IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture);

    /// <summary>ISO codes of the site's languages.</summary>
    IReadOnlyList<string> GetCultures();

    /// <summary>ISO code of the site's default language.</summary>
    string GetDefaultCulture();
}
