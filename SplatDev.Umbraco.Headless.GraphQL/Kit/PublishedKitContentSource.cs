using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.PublishedCache;
using global::Umbraco.Cms.Core.Routing;
using global::Umbraco.Cms.Core.Services;
using global::Umbraco.Cms.Core.Services.Navigation;
using global::Umbraco.Cms.Core.Web;
using global::Umbraco.Extensions;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// Reads kit content from the published cache. Same traversal as the upstream
/// ContentByContentType query, with preview fixed to false.
/// </summary>
public sealed class PublishedKitContentSource(
    IPublishedContentCache contentCache,
    IDocumentNavigationQueryService navigation,
    IPublishedContentStatusFilteringService statusFiltering,
    ILanguageService languageService) : IKitContentSource
{
    public IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture)
    {
        if (!navigation.TryGetRootKeys(out var rootKeys))
        {
            return [];
        }

        var nodes = new List<KitNode>();
        foreach (var key in rootKeys.Distinct())
        {
            var root = contentCache.GetById(false, key);
            if (root is null)
            {
                continue;
            }

            // The traversal may run in preview (a UMB_PREVIEW cookie flips the status filter), so it is
            // used for keys and tree order only. Every node is re-fetched from the published cache.
            foreach (var candidate in root.DescendantsOrSelf(navigation, statusFiltering, culture))
            {
                if (!string.Equals(candidate.ContentType.Alias, contentTypeAlias, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var published = contentCache.GetById(false, candidate.Key);
                if (published is null)
                {
                    continue;
                }

                var varies = published.ContentType.VariesByCulture();
                if (!KitPublishFilter.IsVisible(varies, varies ? published.IsPublished(culture) : published.IsPublished()))
                {
                    continue;
                }

                nodes.Add(ToNode(published, culture));
            }
        }

        return nodes;
    }

    public IReadOnlyList<string> GetCultures() =>
        GetLanguages().Select(l => l.IsoCode).ToList();

    public string GetDefaultCulture()
    {
        var languages = GetLanguages();
        return (languages.FirstOrDefault(l => l.IsDefault) ?? languages.FirstOrDefault())?.IsoCode
               ?? throw new InvalidOperationException("The site has no languages.");
    }

    private List<ILanguage> GetLanguages() =>
        languageService.GetAllAsync().GetAwaiter().GetResult().ToList();

    private static KitNode ToNode(IPublishedContent content, string culture)
    {
        var varies = content.ContentType.VariesByCulture();
        var values = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        foreach (var property in content.Properties)
        {
            values[property.Alias] = KitValueNormalizer.Normalize(
                Resolve(content.Value(property.Alias, varies ? culture : null)));
        }

        return new KitNode(
            content.Key,
            content.Name(culture) ?? content.Name,
            content.Url(culture),
            content.SortOrder,
            values);
    }

    /// <summary>Turns pickers into the URL strings the mapper expects; everything else is left alone.</summary>
    private static object? Resolve(object? value) => value switch
    {
        MediaWithCrops media => media.MediaUrl(),
        IPublishedContent content => content.Url(),
        Link link => link.Url,
        IEnumerable<MediaWithCrops> medias => medias.FirstOrDefault()?.MediaUrl(),
        IEnumerable<IPublishedContent> contents => contents.FirstOrDefault()?.Url(),
        IEnumerable<Link> links => links.FirstOrDefault()?.Url,
        _ => value,
    };
}
