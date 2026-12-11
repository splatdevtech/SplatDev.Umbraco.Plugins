using HotChocolate;
using HotChocolate.CostAnalysis.Types;
using HotChocolate.Types;
using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// Anonymous, published-only kit content fields. Deliberately carries no [Authorize]: the startup
/// kits read this content without a token.
/// </summary>
/// <remarks>
/// HotChocolate gives each query resolver its own service scope by default. Every kit field opts into
/// the request scope instead, so the scoped <see cref="CachingKitContentSource"/> is shared by all the
/// fields and aliases of one request and each document type is read once.
/// </remarks>
[ExtendObjectType(typeof(HotChocolateQueryObject))]
public class KitQuery : IGraphQLQuery
{
    private const int MaxPage = 100;

    /// <summary>
    /// Field cost of every kit field: each one walks the content tree. With the default MaxFieldCost of
    /// 1000, all seven fields fit in one query (801) and an operation with more than ten kit fields does not.
    /// </summary>
    internal const double FieldCost = 100;

    [GraphQLIgnore]
    public void ApplyConfiguration(UHeadlessOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        AddServices(options.UmbracoBuilder.Services);
    }

    /// <summary>The services the kit fields resolve; shared by the credentialed and the kit-only schema.</summary>
    internal static void AddServices(IServiceCollection services)
    {
        services.AddScoped<KitCultureResolver>();
        services.AddScoped<KitNodeReader>();
        services.AddScoped<PublishedKitContentSource>();
        services.AddScoped<IKitContentSource>(sp => new CachingKitContentSource(sp.GetRequiredService<PublishedKitContentSource>()));
    }

    [GraphQLName("courses")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published courses in tree order.")]
    public IReadOnlyList<Course> Courses(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null,
        string? category = null,
        int first = 20,
        int skip = 0) =>
        Page(Nodes(source, resolver, KitContentTypes.Course, culture).Select(KitMapper.ToCourse)
            .Where(c => Matches(c.Category, category)), first, skip);

    [GraphQLName("caseStudies")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published case studies in tree order.")]
    public IReadOnlyList<CaseStudy> CaseStudies(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null,
        string? industry = null,
        int first = 20,
        int skip = 0) =>
        Page(Nodes(source, resolver, KitContentTypes.CaseStudy, culture).Select(KitMapper.ToCaseStudy)
            .Where(c => Matches(c.Industry, industry)), first, skip);

    [GraphQLName("articles")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published articles, newest first; undated articles last.")]
    public IReadOnlyList<Article> Articles(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null,
        int first = 10,
        int skip = 0) =>
        Page(Nodes(source, resolver, KitContentTypes.Article, culture).Select(KitMapper.ToArticle)
            .OrderBy(a => a.PublishDate is null)
            .ThenByDescending(a => a.PublishDate), first, skip);

    [GraphQLName("pricingPlans")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published pricing plans by sort order.")]
    public IReadOnlyList<PricingPlan> PricingPlans(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null) =>
        Nodes(source, resolver, KitContentTypes.PricingPlan, culture).Select(KitMapper.ToPricingPlan)
            .OrderBy(p => p.SortOrder).ToList();

    [GraphQLName("testimonials")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published testimonials in tree order.")]
    public IReadOnlyList<Testimonial> Testimonials(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null,
        string? kind = null,
        int first = 20) =>
        Page(Nodes(source, resolver, KitContentTypes.Testimonial, culture).Select(KitMapper.ToTestimonial)
            .Where(t => Matches(t.Kind, kind)), first, 0);

    [GraphQLName("changelog")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [ListSize(AssumedSize = MaxPage)]
    [GraphQLDescription("Published changelog entries, newest release first.")]
    public IReadOnlyList<ChangelogEntry> Changelog(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null,
        int first = 20,
        int skip = 0) =>
        Page(Nodes(source, resolver, KitContentTypes.ChangelogEntry, culture).Select(KitMapper.ToChangelogEntry)
            .OrderBy(e => e.ReleaseDate is null)
            .ThenByDescending(e => e.ReleaseDate), first, skip);

    [GraphQLName("appConfig")]
    [UseRequestScope]
    [Cost(FieldCost)]
    [GraphQLDescription("The first published app config, or null when there is none.")]
    public AppConfig? AppConfig(
        [Service] IKitContentSource source,
        [Service] KitCultureResolver resolver,
        string? culture = null) =>
        Nodes(source, resolver, KitContentTypes.AppConfig, culture).Select(KitMapper.ToAppConfig).FirstOrDefault();

    private static IReadOnlyList<KitNode> Nodes(IKitContentSource source, KitCultureResolver resolver, string alias, string? culture) =>
        source.GetNodes(alias, resolver.Resolve(culture));

    private static bool Matches(string? value, string? filter) =>
        filter is null || string.Equals(value, filter, StringComparison.OrdinalIgnoreCase);

    private static List<T> Page<T>(IEnumerable<T> items, int first, int skip) =>
        items.Skip(Math.Max(skip, 0)).Take(Math.Clamp(first, 1, MaxPage)).ToList();
}
