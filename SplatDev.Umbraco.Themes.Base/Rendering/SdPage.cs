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

    /// <summary>
    /// The Base assembly's informational version, made safe for a <c>?v=</c> query: the build
    /// metadata after <c>+</c> is dropped and anything outside <c>[0-9A-Za-z.-]</c> is removed.
    /// </summary>
    public static string AssetVersion { get; } = ComputeAssetVersion();

    /// <summary>Bare specifier to URL, as written into the import map.</summary>
    public static IReadOnlyDictionary<string, string> ImportMapEntries { get; } = BuildEntries();

    /// <summary>The culture the client should use for this request.</summary>
    public static string Culture(IVariationContextAccessor accessor)
    {
        var culture = accessor?.VariationContext?.Culture;
        return string.IsNullOrEmpty(culture) ? CultureInfo.CurrentUICulture.Name : culture;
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
