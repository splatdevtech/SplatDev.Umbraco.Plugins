using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors.ValueConverters;

namespace SplatDev.Umbraco.Themes.Base.Rendering;

/// <summary>
/// Turns the <c>sdBrandSettings</c> composition into a <c>:root{...}</c> block of CSS custom
/// properties. Every value is validated against a strict pattern, so the output is safe to
/// emit raw inside a <c>&lt;style&gt;</c> element; anything that fails validation is dropped.
/// </summary>
public static partial class BrandTokens
{
    private enum Kind { Colour, DisplayFont, BodyFont, Radius }

    // Order here is the order of the emitted declarations.
    private static readonly (string Alias, string Token, Kind Kind)[] Map =
    [
        ("brandPrimary", "--sd-color-primary", Kind.Colour),
        ("brandAccent", "--sd-color-accent", Kind.Colour),
        ("brandInk", "--sd-color-ink", Kind.Colour),
        ("brandSurface", "--sd-color-surface", Kind.Colour),
        ("fontDisplay", "--sd-font-display", Kind.DisplayFont),
        ("fontBody", "--sd-font-body", Kind.BodyFont),
        ("radius", "--sd-radius", Kind.Radius),
    ];

    /// <summary>The property aliases this class reads.</summary>
    public static IReadOnlyList<string> Aliases { get; } = Map.Select(m => m.Alias).ToArray();

    [GeneratedRegex(@"^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$")]
    private static partial Regex ColourPattern();

    [GeneratedRegex(@"^[A-Za-z0-9 \-]{1,48}$")]
    private static partial Regex FontPattern();

    [GeneratedRegex(@"^[0-9]{1,2}(\.[0-9]{1,3})?(px|rem)$")]
    private static partial Regex RadiusPattern();

    /// <summary>
    /// Renders the valid values as a <c>:root{...}</c> block, or an empty string when none is valid.
    /// </summary>
    public static string Render(IReadOnlyDictionary<string, string?> values)
    {
        ArgumentNullException.ThrowIfNull(values);

        var declarations = new List<string>();
        foreach (var (alias, token, kind) in Map)
        {
            if (!values.TryGetValue(alias, out var raw) || raw is null)
            {
                continue;
            }

            var css = Validate(raw, kind);
            if (css is not null)
            {
                declarations.Add($"{token}:{css}");
            }
        }

        return declarations.Count == 0
            ? string.Empty
            : new StringBuilder(":root{").AppendJoin(';', declarations).Append('}').ToString();
    }

    /// <summary>
    /// Reads the brand aliases that <paramref name="root"/> has. Colour picker values are
    /// normalised to their colour, whether they arrive as a <see cref="ColorPickerValueConverter.PickedColor"/>
    /// (swatch picker configured with labels), a bare hex string (the eye dropper used by
    /// <c>sdBrandColor</c>, e.g. <c>#8056d1</c>) or the stored JSON object.
    /// </summary>
    public static IReadOnlyDictionary<string, string?> FromContent(IPublishedContent? root)
    {
        var result = new Dictionary<string, string?>(StringComparer.Ordinal);
        if (root is null)
        {
            return result;
        }

        foreach (var (alias, _, _) in Map)
        {
            // GetProperty(alias) != null is what HasProperty means; reading through the
            // property keeps this free of the service-locator Value<T>() extensions.
            var property = root.GetProperty(alias);
            if (property is null)
            {
                continue;
            }

            result[alias] = Normalise(property.GetValue());
        }

        return result;
    }

    private static string? Validate(string raw, Kind kind)
    {
        // .NET's '$' also matches before a final '\n', so the patterns alone would accept
        // "8px\n"; a newline is never a valid token value.
        if (raw.Contains('\n'))
        {
            return null;
        }

        switch (kind)
        {
            case Kind.Colour:
                if (!ColourPattern().IsMatch(raw))
                {
                    return null;
                }

                return raw.StartsWith('#') ? raw : "#" + raw;
            case Kind.DisplayFont:
                return FontPattern().IsMatch(raw) ? $"\"{raw}\", serif" : null;
            case Kind.BodyFont:
                return FontPattern().IsMatch(raw) ? $"\"{raw}\", sans-serif" : null;
            case Kind.Radius:
                return RadiusPattern().IsMatch(raw) ? raw : null;
            default:
                return null;
        }
    }

    private static string? Normalise(object? value)
    {
        switch (value)
        {
            case null:
                return null;
            case ColorPickerValueConverter.PickedColor picked:
                return picked.Color;
            case string s when s.TrimStart().StartsWith('{'):
                return ColourFromJson(s);
            case string s:
                return s;
            default:
                return value.ToString();
        }
    }

    private static string? ColourFromJson(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.ValueKind == JsonValueKind.Object
                   && doc.RootElement.TryGetProperty("value", out var v)
                   && v.ValueKind == JsonValueKind.String
                ? v.GetString()
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
