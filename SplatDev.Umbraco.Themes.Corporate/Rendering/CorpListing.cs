using System.Globalization;

namespace SplatDev.Umbraco.Themes.Corporate.Rendering;

/// <summary>Values the Corporate views write into the <c>corp-work</c> and <c>corp-insights</c> sections.</summary>
public static class CorpListing
{
    /// <summary>The document type of the work listing under the root.</summary>
    public const string CorpWorkList = "corpWorkList";

    /// <summary>The document type of the insights listing under the root.</summary>
    public const string CorpInsightsList = "corpInsightsList";

    /// <summary>
    /// The <c>industries</c> attribute of <c>corp-work</c>: the distinct values exactly as
    /// stored (GraphQL matches them case-insensitively, without trimming), in the order given,
    /// blanks dropped, comma-joined.
    /// </summary>
    public static string Industries(IEnumerable<string?> values) => string.Join(",", IndustryValues(values));

    /// <summary>The distinct industry values behind <see cref="Industries"/>, in order.</summary>
    public static IReadOnlyList<string> IndustryValues(IEnumerable<string?> values) =>
        values.Where(v => !string.IsNullOrWhiteSpace(v)).Select(v => v!).Distinct(StringComparer.Ordinal).ToList();

    /// <summary>
    /// The <c>industry-labels</c> attribute of <c>corp-work</c>: one label per value, in the same
    /// order. A comma inside a label becomes a space so the two lists stay parallel.
    /// </summary>
    public static string IndustryLabels(IEnumerable<string> values, Func<string, string> label) =>
        string.Join(",", values.Select(v => label(v).Replace(',', ' ')));

    /// <summary>
    /// The visible date of an article row: the culture's long date without the weekday
    /// ("March 7, 2026", "7 de marzo de 2026"), close to the <c>dateStyle: "medium"</c> that
    /// corp-insights uses when it redraws the rows.
    /// </summary>
    public static string DisplayDate(DateTime date, CultureInfo culture)
    {
        var pattern = culture.DateTimeFormat.LongDatePattern;
        var trimmed = System.Text.RegularExpressions.Regex.Replace(pattern, @"\s*dddd[,.]?\s*", " ").Trim();
        return date.ToString(string.IsNullOrEmpty(trimmed) ? "d" : trimmed, culture);
    }

    /// <summary>The machine-readable <c>datetime</c> of a <c>&lt;time&gt;</c>: <c>yyyy-MM-dd</c> in every culture.</summary>
    public static string IsoDate(DateTime date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
