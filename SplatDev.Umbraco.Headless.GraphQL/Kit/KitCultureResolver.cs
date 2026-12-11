using global::Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

public sealed class KitCultureResolver(IKitContentSource source, IVariationContextAccessor accessor)
{
    public string Resolve(string? requested)
    {
        if (requested is not null)
        {
            return Match(requested) ?? throw new UnknownCultureException(requested);
        }

        var fromRequest = accessor.VariationContext?.Culture;
        if (!string.IsNullOrEmpty(fromRequest) && Match(fromRequest) is { } site)
        {
            return site;
        }

        return source.GetDefaultCulture();
    }

    private string? Match(string culture) =>
        source.GetCultures().FirstOrDefault(c => string.Equals(c, culture, StringComparison.OrdinalIgnoreCase));
}
