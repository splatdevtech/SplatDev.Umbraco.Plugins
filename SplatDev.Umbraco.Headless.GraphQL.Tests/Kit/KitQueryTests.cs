using HotChocolate;
using System.Reflection;
using HotChocolate.Authorization;
using HotChocolate.Execution;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using static SplatDev.Umbraco.Headless.GraphQL.Tests.Kit.KitSchema;
using P = SplatDev.Umbraco.Headless.GraphQL.Kit.KitContentTypes.Props;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitQueryTests
{
    private static KitNode Course(string name, string category) =>
        Node(name, 0, (P.Category, category));

    private static FakeKitSource CourseSource() => new FakeKitSource()
        .Add(KitContentTypes.Course, "en-US",
            Course("Botox Basics", "Injectables"),
            Course("Laser Intro", "Devices"),
            Course("Filler Advanced", "injectables"))
        .Add(KitContentTypes.Course, "pt-BR", Course("Curso Unico", "Injectaveis"));

    private static string[] Names(Dictionary<string, object?> data, string field) =>
        ((IEnumerable<object?>)data[field]!).Cast<Dictionary<string, object?>>().Select(d => (string)d["name"]!).ToArray();

    private static Dictionary<string, object?> Data(HotChocolate.Execution.IOperationResult result) =>
        result.ToJson().Length == 0 ? [] : System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>(result.ToJson())
            .GetProperty("data").EnumerateObject()
            .ToDictionary(p => p.Name, p => Convert(p.Value));

    private static object? Convert(System.Text.Json.JsonElement e) => e.ValueKind switch
    {
        System.Text.Json.JsonValueKind.Array => e.EnumerateArray().Select(Convert).ToList(),
        System.Text.Json.JsonValueKind.Object => e.EnumerateObject().ToDictionary(p => p.Name, p => Convert(p.Value)),
        System.Text.Json.JsonValueKind.String => e.GetString(),
        System.Text.Json.JsonValueKind.Number => e.GetDecimal(),
        System.Text.Json.JsonValueKind.True => true,
        System.Text.Json.JsonValueKind.False => false,
        _ => null,
    };

    [Fact]
    public async Task Courses_FiltersByCategory_CaseInsensitive()
    {
        var result = await QueryAsync(CourseSource(), "{ courses(category: \"injectables\") { name } }");

        Assert.Empty(result.Errors ?? []);
        Assert.Equal(["Botox Basics", "Filler Advanced"], Names(Data(result), "courses"));
    }

    [Fact]
    public async Task Courses_UsesRequestedCulture()
    {
        var result = await QueryAsync(CourseSource(), "{ courses(culture: \"pt-BR\") { name } }");

        Assert.Equal(["Curso Unico"], Names(Data(result), "courses"));
    }

    [Fact]
    public async Task Courses_UnknownCulture_ReturnsUnknownCultureError()
    {
        var result = await QueryAsync(CourseSource(), "{ courses(culture: \"fr-FR\") { name } }");

        var error = Assert.Single(result.Errors!);
        Assert.Equal("UNKNOWN_CULTURE", error.Code);
        Assert.Equal("UNKNOWN_CULTURE", error.Extensions!["code"]);
        Assert.Equal("Unknown culture 'fr-FR'.", error.Message);
        // [Course!]! is non-null, so the null propagates up and data itself is null.
        Assert.Null(result.Data);
    }

    [Fact]
    public async Task Courses_FirstAbove100_IsClamped()
    {
        var source = new FakeKitSource().Add(KitContentTypes.Course, "en-US",
            Enumerable.Range(0, 150).Select(i => Course($"C{i:000}", "x")).ToArray());

        var result = await QueryAsync(source, "{ courses(first: 5000) { name } }");

        Assert.Equal(100, Names(Data(result), "courses").Length);
    }

    [Fact]
    public async Task Courses_NonPositiveFirst_ClampsToOne_NegativeSkip_StartsAtFirst()
    {
        var source = CourseSource();

        var first = await QueryAsync(source, "{ courses(first: -1) { name } }");
        Assert.Equal(["Botox Basics"], Names(Data(first), "courses"));

        var skip = await QueryAsync(source, "{ courses(skip: -5, first: 2) { name } }");
        Assert.Equal(["Botox Basics", "Laser Intro"], Names(Data(skip), "courses"));
    }

    [Fact]
    public async Task Courses_SkipAndFirst_PageThroughTreeOrder()
    {
        var result = await QueryAsync(CourseSource(), "{ courses(skip: 1, first: 1) { name } }");

        Assert.Equal(["Laser Intro"], Names(Data(result), "courses"));
    }

    [Fact]
    public async Task CaseStudies_FiltersByIndustry_CaseInsensitive()
    {
        var source = new FakeKitSource().Add(KitContentTypes.CaseStudy, "en-US",
            Node("A", 0, (P.Industry, "Retail")), Node("B", 0, (P.Industry, "Health")));

        var result = await QueryAsync(source, "{ caseStudies(industry: \"RETAIL\") { name } }");

        Assert.Equal(["A"], Names(Data(result), "caseStudies"));
    }

    [Fact]
    public async Task Testimonials_FiltersByKind()
    {
        var source = new FakeKitSource().Add(KitContentTypes.Testimonial, "en-US",
            Node("T1", 0, (P.Quote, "q1"), (P.AuthorName, "Ann"), (P.Kind, "Student")),
            Node("T2", 0, (P.Quote, "q2"), (P.AuthorName, "Bob"), (P.Kind, "Clinic")));

        var result = await QueryAsync(source, "{ testimonials(kind: \"clinic\") { authorName } }");

        var rows = (IEnumerable<object?>)Data(result)["testimonials"]!;
        Assert.Equal("Bob", Assert.Single(rows.Cast<Dictionary<string, object?>>())["authorName"]);
    }

    [Fact]
    public async Task Articles_NewestFirst_NullDatesLast()
    {
        var source = new FakeKitSource().Add(KitContentTypes.Article, "en-US",
            Node("Old", 0, (P.PublishDate, new DateTime(2024, 1, 1))),
            Node("Undated"),
            Node("New", 0, (P.PublishDate, new DateTime(2026, 5, 1))));

        var result = await QueryAsync(source, "{ articles { name } }");

        Assert.Equal(["New", "Old", "Undated"], Names(Data(result), "articles"));
    }

    [Fact]
    public async Task Changelog_NewestFirst()
    {
        var source = new FakeKitSource().Add(KitContentTypes.ChangelogEntry, "en-US",
            Node("v1", 0, (P.Version, "1.0"), (P.ReleaseDate, new DateTime(2025, 1, 1))),
            Node("v2", 0, (P.Version, "2.0"), (P.ReleaseDate, new DateTime(2026, 1, 1))));

        var result = await QueryAsync(source, "{ changelog { version } }");

        var rows = ((IEnumerable<object?>)Data(result)["changelog"]!).Cast<Dictionary<string, object?>>();
        Assert.Equal(["2.0", "1.0"], rows.Select(r => (string)r["version"]!));
    }

    /// <summary>Tree order, like every other list: the source already returns it, so no extra sort.</summary>
    [Fact]
    public async Task PricingPlans_InTreeOrder()
    {
        var source = new FakeKitSource().Add(KitContentTypes.PricingPlan, "en-US",
            Node("Pro", 2), Node("Free", 0), Node("Team", 1));

        var result = await QueryAsync(source, "{ pricingPlans { name } }");

        Assert.Equal(["Pro", "Free", "Team"], Names(Data(result), "pricingPlans"));
    }

    [Fact]
    public async Task Testimonials_SkipAndFirst_PageThroughTreeOrder()
    {
        var source = new FakeKitSource().Add(KitContentTypes.Testimonial, "en-US",
            Node("T1", 0, (P.AuthorName, "Ann")), Node("T2", 0, (P.AuthorName, "Bob")), Node("T3", 0, (P.AuthorName, "Cy")));

        var result = await QueryAsync(source, "{ testimonials(skip: 1, first: 1) { authorName } }");

        Assert.Empty(result.Errors ?? []);
        var rows = (IEnumerable<object?>)Data(result)["testimonials"]!;
        Assert.Equal("Bob", Assert.Single(rows.Cast<Dictionary<string, object?>>())["authorName"]);
    }

    [Fact]
    public async Task AppConfig_NoNode_IsNull()
    {
        var result = await QueryAsync(new FakeKitSource(), "{ appConfig { iosStoreUrl } }");

        Assert.Empty(result.Errors ?? []);
        Assert.Null(Data(result)["appConfig"]);
    }

    [Fact]
    public async Task AppConfig_ReturnsFirstNode()
    {
        var source = new FakeKitSource().Add(KitContentTypes.AppConfig, "en-US",
            Node("cfg", 0, (P.IosStoreUrl, "https://ios")), Node("cfg2", 0, (P.IosStoreUrl, "https://other")));

        var result = await QueryAsync(source, "{ appConfig { iosStoreUrl } }");

        var cfg = (Dictionary<string, object?>)Data(result)["appConfig"]!;
        Assert.Equal("https://ios", cfg["iosStoreUrl"]);
    }

    [Fact]
    public void KitFields_HaveNoAuthorizeDirective()
    {
        var methods = typeof(KitQuery).GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly);

        Assert.NotEmpty(methods);
        Assert.All(methods, m => Assert.Empty(m.GetCustomAttributes<AuthorizeAttribute>(inherit: true)));
        Assert.Empty(typeof(KitQuery).GetCustomAttributes<AuthorizeAttribute>(inherit: true));
    }
}
