using System.Collections;
using Microsoft.AspNetCore.Html;
using Umbraco.Cms.Core.Strings;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>Reduces Umbraco property values to the plain shapes <see cref="KitMapper"/> understands.</summary>
internal static class KitValueNormalizer
{
    public static object? Normalize(object? value) => value switch
    {
        null => null,
        string => value,
        IHtmlEncodedString html => html.ToHtmlString() ?? string.Empty,
        HtmlString html => html.Value ?? string.Empty,
        IEnumerable<string> strings => strings.ToList(),
        IEnumerable items when value is not IConvertible => ToStringList(items),
        _ => value,
    };

    private static List<string> ToStringList(IEnumerable items)
    {
        var list = new List<string>();
        foreach (var item in items)
        {
            if (item is not null)
            {
                list.Add(Convert.ToString(item, System.Globalization.CultureInfo.InvariantCulture) ?? string.Empty);
            }
        }
        return list;
    }
}
