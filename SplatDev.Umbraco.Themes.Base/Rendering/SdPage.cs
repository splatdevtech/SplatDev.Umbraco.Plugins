using System.Globalization;
using Microsoft.Extensions.Configuration;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Themes.Base.Rendering;

/// <summary>Page-level values the kit layout (<c>/Views/SdKit/_SdLayout.cshtml</c>) writes into the shell.</summary>
public static class SdPage
{
    private const string Dist = "/App_Plugins/ThemesBase/dist/";

    /// <summary>Schemes <see cref="SafeHref"/> refuses: they run script when followed.</summary>
    private static readonly string[] UnsafeSchemes = ["javascript:", "data:", "vbscript:"];

    /// <summary>
    /// The one URL of the kit core module. The layout loads it, and kits import exactly this
    /// string: any other spelling of it, a query string included, makes the browser evaluate a
    /// second copy, whose <c>customElements.define</c> calls then throw. Cache busting is done
    /// with <c>Cache-Control: no-cache</c> (see <c>ThemesBaseAssetsComposer</c>), not a <c>?v=</c>.
    /// </summary>
    public const string CoreModuleUrl = Dist + "core.js";

    /// <summary>The one URL of the shared Lit runtime; kits map <c>lit</c> and <c>lit/*</c> here. Same rule as <see cref="CoreModuleUrl"/>.</summary>
    public const string LitModuleUrl = Dist + "lit.js";

    /// <summary>Used when neither the variation context nor the UI culture names a culture.</summary>
    public const string DefaultCulture = "en";

    /// <summary>
    /// The culture for this request: the variation context's culture, else
    /// <see cref="CultureInfo.CurrentUICulture"/>, else <see cref="DefaultCulture"/>. Never empty,
    /// so the layout writes the same value to <c>lang</c> and <c>data-sd-culture</c>.
    /// </summary>
    public static string Culture(IVariationContextAccessor accessor)
    {
        var culture = accessor?.VariationContext?.Culture;
        if (string.IsNullOrWhiteSpace(culture))
        {
            culture = CultureInfo.CurrentUICulture.Name;
        }

        return string.IsNullOrWhiteSpace(culture) ? DefaultCulture : culture;
    }

    /// <summary>
    /// Returns <paramref name="href"/> trimmed, or null when it is blank or uses a script-capable
    /// scheme (<c>javascript:</c>, <c>data:</c>, <c>vbscript:</c>). The scheme is checked the way a
    /// browser reads it: whitespace and control characters are ignored and case does not matter.
    /// </summary>
    public static string? SafeHref(string? href)
    {
        if (string.IsNullOrWhiteSpace(href))
        {
            return null;
        }

        var probe = new string(href.Where(c => !char.IsControl(c) && !char.IsWhiteSpace(c)).ToArray());
        foreach (var scheme in UnsafeSchemes)
        {
            if (probe.StartsWith(scheme, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }
        }

        return href.Trim();
    }

    /// <summary>The GraphQL endpoint path, from <c>SplatDev:GraphQL:Path</c>, defaulting to <c>/graphql</c>.</summary>
    public static string GraphQLPath(IConfiguration config)
    {
        var path = config?["SplatDev:GraphQL:Path"];
        return string.IsNullOrWhiteSpace(path) ? "/graphql" : path;
    }
}
