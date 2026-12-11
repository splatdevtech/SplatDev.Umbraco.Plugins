using global::Umbraco.Cms.Core;
using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.Routing;
using global::Umbraco.Extensions;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// Reduces a published node to a <see cref="KitNode"/> for one culture. Only the properties the mapper
/// uses (<see cref="KitContentTypes.PropertiesOf"/>) are converted. Every URL, the node's own and any
/// picked content, media or link, is absolute and in the requested culture.
/// </summary>
public sealed class KitNodeReader(IPublishedUrlProvider urls)
{
    public KitNode Read(IPublishedContent content, string contentTypeAlias, string culture)
    {
        ArgumentNullException.ThrowIfNull(content);

        var values = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        foreach (var alias in KitContentTypes.PropertiesOf(contentTypeAlias))
        {
            if (content.GetProperty(alias) is not { } property)
            {
                continue;
            }

            // An invariant property has one value whatever culture is asked for.
            var valueCulture = property.PropertyType.Variations.VariesByCulture() ? culture : null;
            values[alias] = property.HasValue(valueCulture)
                ? KitValueNormalizer.Normalize(Resolve(property.GetValue(valueCulture), culture))
                : null;
        }

        return new KitNode(content.Key, NameOf(content, culture), Url(content, culture), content.SortOrder, values);
    }

    private static string NameOf(IPublishedContent content, string culture) =>
        content.ContentType.VariesByCulture() && content.Cultures.TryGetValue(culture, out var info) && !string.IsNullOrEmpty(info.Name)
            ? info.Name
            : content.Name;

    private string? Url(IPublishedContent content, string culture) =>
        content.ItemType == PublishedItemType.Media
            ? urls.GetMediaUrl(content, UrlMode.Absolute, culture)
            : urls.GetUrl(content, UrlMode.Absolute, culture);

    /// <summary>Turns pickers into the absolute URL strings the mapper expects; everything else is left alone.</summary>
    private object? Resolve(object? value, string culture) => value switch
    {
        IPublishedContent picked => Url(picked, culture),
        Link link => LinkUrl(link, culture),
        IEnumerable<IPublishedContent> picked => picked.FirstOrDefault() is { } first ? Url(first, culture) : null,
        IEnumerable<Link> links => links.FirstOrDefault() is { } first ? LinkUrl(first, culture) : null,
        _ => value,
    };

    /// <summary>
    /// A link to content or media is re-resolved absolute in the requested culture (the stored URL is
    /// relative and in whatever culture the value was converted in), keeping its query string and anchor.
    /// External links are returned as entered.
    /// </summary>
    private string? LinkUrl(Link link, string culture)
    {
        if (link.Udi is GuidUdi udi && link.Type is LinkType.Content or LinkType.Media)
        {
            var url = link.Type == LinkType.Media
                ? urls.GetMediaUrl(udi.Guid, UrlMode.Absolute, culture)
                : urls.GetUrl(udi.Guid, UrlMode.Absolute, culture);

            if (!string.IsNullOrEmpty(url) && url != "#")
            {
                return url + Suffix(link.Url);
            }
        }

        return link.Url;
    }

    private static string Suffix(string? url)
    {
        if (string.IsNullOrEmpty(url))
        {
            return string.Empty;
        }

        var at = url.IndexOfAny(['?', '#']);
        return at < 0 ? string.Empty : url[at..];
    }
}
