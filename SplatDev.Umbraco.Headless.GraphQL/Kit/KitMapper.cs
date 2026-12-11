using SplatDev.Umbraco.Headless.GraphQL.Kit.Models;
using P = SplatDev.Umbraco.Headless.GraphQL.Kit.KitContentTypes.Props;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>Maps <see cref="KitNode"/> values onto the kit records. Missing or unconvertible values become null.</summary>
public static class KitMapper
{
    public static Course ToCourse(KitNode node) => new(
        node.Key, node.Name, node.Url,
        Get<string>(node, P.Category), Get<string>(node, P.Summary), Get<string>(node, P.Image),
        GetValue<DateTime>(node, P.StartDate), GetValue<int>(node, P.DurationHours), Get<string>(node, P.Format),
        GetValue<int>(node, P.ClassSize), GetValue<int>(node, P.SeatsLeft), Get<string>(node, P.EnrolUrl));

    public static CaseStudy ToCaseStudy(KitNode node) => new(
        node.Key, node.Name, node.Url,
        Get<string>(node, P.Industry), Get<string>(node, P.Summary), Get<string>(node, P.Image));

    public static Article ToArticle(KitNode node) => new(
        node.Key, node.Name, node.Url,
        Get<string>(node, P.Summary), Get<string>(node, P.Image), GetValue<DateTime>(node, P.PublishDate));

    public static PricingPlan ToPricingPlan(KitNode node) => new(
        node.Key, node.Name, Get<string>(node, P.Summary),
        GetValue<decimal>(node, P.MonthlyPrice), GetValue<decimal>(node, P.YearlyPrice), Get<string>(node, P.Currency),
        GetList(node, P.Features), GetValue<bool>(node, P.IsPopular) ?? false,
        Get<string>(node, P.CtaText), Get<string>(node, P.CtaUrl), node.SortOrder);

    public static Testimonial ToTestimonial(KitNode node) => new(
        node.Key, Get<string>(node, P.Quote) ?? string.Empty, Get<string>(node, P.AuthorName) ?? node.Name,
        Get<string>(node, P.AuthorRole), Get<string>(node, P.Kind), Get<string>(node, P.Photo));

    // The contract defines no separate title property, so the title is always the node name.
    public static ChangelogEntry ToChangelogEntry(KitNode node) => new(
        node.Key, Get<string>(node, P.Version) ?? string.Empty, node.Name,
        Get<string>(node, P.Body), GetValue<DateTime>(node, P.ReleaseDate));

    public static AppConfig ToAppConfig(KitNode node) => new(
        Get<string>(node, P.IosStoreUrl), Get<string>(node, P.AndroidStoreUrl),
        Get<string>(node, P.MinimumIosVersion), Get<string>(node, P.MinimumAndroidVersion),
        GetList(node, P.FeatureFlags));

    private static T? Get<T>(KitNode node, string alias)
        where T : class => TryConvert(node, alias, typeof(T)) as T;

    private static T? GetValue<T>(KitNode node, string alias)
        where T : struct => TryConvert(node, alias, typeof(T)) is T converted ? converted : null;

    private static object? TryConvert(KitNode node, string alias, Type target)
    {
        if (!node.Values.TryGetValue(alias, out var value) || value is null)
        {
            return null;
        }

        if (target.IsInstanceOfType(value))
        {
            return value;
        }

        try
        {
            return Convert.ChangeType(value, target, System.Globalization.CultureInfo.InvariantCulture);
        }
        catch (Exception ex) when (ex is InvalidCastException or FormatException or OverflowException)
        {
            return null;
        }
    }

    private static IReadOnlyList<string> GetList(KitNode node, string alias) =>
        node.Values.TryGetValue(alias, out var value) && value is IEnumerable<string> items
            ? items.ToList()
            : [];
}
