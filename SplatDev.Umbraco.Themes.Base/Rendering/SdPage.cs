using System.Globalization;
using System.Reflection;
using System.Text.Json;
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
    /// The Base assembly's informational version, made safe for a <c>?v=</c> query: the build
    /// metadata after <c>+</c> is dropped and anything outside <c>[0-9A-Za-z.-]</c> is removed.
    /// </summary>
    public static string AssetVersion { get; } = ComputeAssetVersion();

    /// <summary>Bare specifier to URL, as written into the import map.</summary>
    public static IReadOnlyDictionary<string, string> ImportMapEntries { get; } = BuildEntries();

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

    /// <summary>
    /// The import map as JSON. Serialised with System.Text.Json, whose default encoder escapes
    /// <c>&lt;</c>, <c>&gt;</c> and <c>&amp;</c>, so the text cannot close the script element it sits in.
    /// </summary>
    public static string ImportMapJson() =>
        JsonSerializer.Serialize(new Dictionary<string, IReadOnlyDictionary<string, string>>
        {
            ["imports"] = ImportMapEntries,
        });

    private static Dictionary<string, string> BuildEntries()
    {
        var lit = $"{Dist}lit.js?v={AssetVersion}";
        return new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["lit"] = lit,
            ["lit/decorators.js"] = lit,
            ["lit/directives/class-map.js"] = lit,
            ["lit/directives/style-map.js"] = lit,
            ["lit/directives/if-defined.js"] = lit,
            ["lit/directives/repeat.js"] = lit,
            ["@splatdev/themes-core"] = $"{Dist}core.js?v={AssetVersion}",
        };
    }

    private static string ComputeAssetVersion()
    {
        var assembly = typeof(SdPage).Assembly;
        var version = assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
                      ?? assembly.GetName().Version?.ToString()
                      ?? "0";
        var plus = version.IndexOf('+');
        if (plus >= 0)
        {
            version = version[..plus];
        }

        var safe = new string(version.Where(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-').ToArray());
        return safe.Length == 0 ? "0" : safe;
    }
}
