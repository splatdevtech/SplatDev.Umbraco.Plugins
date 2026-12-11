namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

internal static class KitPublishFilter
{
    /// <summary>
    /// Decides visibility from a lookup against the published cache. <paramref name="isPublished"/> is
    /// <c>IsPublished(culture)</c> for variant types and <c>IsPublished()</c> for invariant ones, so a
    /// saved-but-never-published node is hidden either way.
    /// </summary>
    public static bool IsVisible(bool variesByCulture, bool isPublished) => isPublished;
}
