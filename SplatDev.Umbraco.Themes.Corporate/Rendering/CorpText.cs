using Umbraco.Cms.Core.Dictionary;

namespace SplatDev.Umbraco.Themes.Corporate.Rendering;

/// <summary>Dictionary text for the Corporate views.</summary>
public static class CorpText
{
    /// <summary>
    /// The <c>Corp.*</c> dictionary item <paramref name="key"/> in the current culture, or
    /// <paramref name="fallback"/> when the item is missing or blank. Umbraco answers an unknown
    /// key with an empty string, so without the fallback a missing item renders as nothing.
    /// The views pass the item's English text from <c>Config/umbraco.yml</c> as the fallback,
    /// and <c>CorporateViewTests</c> checks that they match.
    /// </summary>
    public static string T(this ICultureDictionary? dictionary, string key, string fallback)
    {
        var value = dictionary?[key];
        return string.IsNullOrWhiteSpace(value) ? fallback : value;
    }

    /// <summary>
    /// The display label of an industry filter value: <c>Corp.Industry.&lt;value&gt;</c>, else the
    /// value itself. The value stays the GraphQL filter key; only the text shown is translated.
    /// </summary>
    public static string Industry(this ICultureDictionary? dictionary, string value) =>
        dictionary.T("Corp.Industry." + value, value);
}
