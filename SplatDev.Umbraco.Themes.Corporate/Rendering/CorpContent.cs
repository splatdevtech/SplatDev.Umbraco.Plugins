using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.Blocks;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Strings;
using Umbraco.Extensions;

namespace SplatDev.Umbraco.Themes.Corporate.Rendering;

/// <summary>
/// Guarded property reads for the Corporate views. Each returns null when the property is
/// missing from the type or has no value in the current culture, so a view only writes a slot
/// that has content and never throws on a type that lacks the alias.
/// </summary>
public static class CorpContent
{
    public static string? Text(this IPublishedElement? element, string alias) =>
        Has(element, alias) ? element!.Value<string>(alias) is { } s && !string.IsNullOrWhiteSpace(s) ? s : null : null;

    /// <summary>A single picked media item (Umbraco.MediaPicker3).</summary>
    public static IPublishedContent? Media(this IPublishedElement? element, string alias) =>
        Has(element, alias) ? element!.Value<IPublishedContent>(alias) : null;

    /// <summary>A single link (Umbraco.MultiUrlPicker with one item).</summary>
    public static Link? LinkValue(this IPublishedElement? element, string alias) =>
        Has(element, alias) ? element!.Value<Link>(alias) : null;

    /// <summary>A rich text value, written as HTML by <c>UmbracoViewPage</c>.</summary>
    public static IHtmlEncodedString? Html(this IPublishedElement? element, string alias) =>
        Has(element, alias) ? element!.Value<IHtmlEncodedString>(alias) is { } h && !string.IsNullOrWhiteSpace(h.ToHtmlString()) ? h : null : null;

    public static IReadOnlyList<IPublishedElement> Blocks(this IPublishedElement? element, string alias) =>
        Has(element, alias) && element!.Value<BlockListModel>(alias) is { } blocks
            ? blocks.Select(b => b.Content).ToList()
            : Array.Empty<IPublishedElement>();

    /// <summary>A date, or null when it is unset (never <see cref="DateTime.MinValue"/>).</summary>
    public static DateTime? Date(this IPublishedElement? element, string alias) =>
        Has(element, alias) && element!.Value<DateTime>(alias) is var d && d != default ? d : null;

    /// <summary>
    /// A link's label: its title, else the name of the page it points at, else null. There is
    /// no invented fallback text, which would be in the wrong language on every other site.
    /// </summary>
    public static string? Label(this Link? link, IPublishedContentQuery? query)
    {
        if (link == null) return null;
        if (!string.IsNullOrWhiteSpace(link.Name)) return link.Name;
        return link.Udi != null ? query?.Content(link.Udi)?.Name : null;
    }

    /// <summary>The URL of a media item, or null.</summary>
    public static string? MediaUrl(this IPublishedContent? media) => media?.Url();

    /// <summary>
    /// The published children of <paramref name="parent"/> of type <paramref name="alias"/>, in
    /// tree order. Filtering by type is what keeps template-less data nodes (kitTestimonial
    /// under the root) out of every listing that is not about them.
    /// </summary>
    public static IReadOnlyList<IPublishedContent> ChildrenOfType(this IPublishedContent? parent, string alias) =>
        parent?.Children()?.Where(c => c.ContentType.Alias == alias).ToList() ?? new List<IPublishedContent>();

    /// <summary>The first child of <paramref name="parent"/> of type <paramref name="alias"/>.</summary>
    public static IPublishedContent? FirstChildOfType(this IPublishedContent? parent, string alias) =>
        parent.ChildrenOfType(alias).FirstOrDefault();

    /// <summary>Articles newest first, undated last, as the GraphQL <c>articles</c> query orders them.</summary>
    public static IReadOnlyList<IPublishedContent> NewestFirst(this IEnumerable<IPublishedContent> articles, string dateAlias) =>
        articles.OrderBy(a => a.Date(dateAlias) is null).ThenByDescending(a => a.Date(dateAlias)).ToList();

    private static bool Has(IPublishedElement? element, string alias) =>
        element != null && element.HasProperty(alias) && element.HasValue(alias);
}
