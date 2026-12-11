using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.Services;
using global::Umbraco.Extensions;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// Decides whether a node fetched from the published cache may be served anonymously: it must be
/// published (in the requested culture, for a culture-variant type) and must not sit under a
/// member-protected page. Protection is inherited, and <see cref="IPublicAccessService.IsProtected(string)"/>
/// checks every id on the node's path, so a rule on any ancestor hides the node.
/// </summary>
internal static class KitPublishFilter
{
    public static bool IsVisible(IPublishedContent published, string culture, IPublicAccessService publicAccess)
    {
        var varies = published.ContentType.VariesByCulture();
        var isPublished = varies ? published.IsPublished(culture) : published.IsPublished(null);
        return isPublished && !publicAccess.IsProtected(published.Path).Success;
    }
}
