using SplatDev.Umbraco.Headless.GraphQL.Kit;
using SplatDev.Umbraco.Headless.GraphQL.Kit.Models;
using P = SplatDev.Umbraco.Headless.GraphQL.Kit.KitContentTypes.Props;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitMapperTests
{
    private static KitNode Node(string name = "Node", params (string Alias, object? Value)[] values) =>
        new(Guid.NewGuid(), name, "/node/", 3, values.ToDictionary(v => v.Alias, v => v.Value));

    [Fact]
    public void ToCourse_MapsEveryProperty()
    {
        var start = new DateTime(2027, 2, 1, 9, 0, 0);
        var node = Node("Welding 101",
            (P.Category, "Trades"), (P.Summary, "Learn to weld"), (P.Image, "/media/weld.jpg"),
            (P.StartDate, start), (P.DurationHours, 40), (P.Format, "In person"),
            (P.ClassSize, 12), (P.SeatsLeft, 4), (P.EnrolUrl, "/enrol/welding"));

        var course = KitMapper.ToCourse(node);

        Assert.Equal(node.Key, course.Key);
        Assert.Equal("Welding 101", course.Name);
        Assert.Equal("/node/", course.Url);
        Assert.Equal("Trades", course.Category);
        Assert.Equal("Learn to weld", course.Summary);
        Assert.Equal("/media/weld.jpg", course.ImageUrl);
        Assert.Equal(start, course.StartDate);
        Assert.Equal(40, course.DurationHours);
        Assert.Equal("In person", course.Format);
        Assert.Equal(12, course.ClassSize);
        Assert.Equal(4, course.SeatsLeft);
        Assert.Equal("/enrol/welding", course.EnrolUrl);
    }

    [Fact]
    public void ToCourse_MissingOptionalValues_AreNull()
    {
        var course = KitMapper.ToCourse(Node("Only name"));

        Assert.Equal("Only name", course.Name);
        Assert.Null(course.ImageUrl);
        Assert.Null(course.StartDate);
        Assert.Null(course.ClassSize);
        Assert.Null(course.SeatsLeft);
        Assert.Null(course.EnrolUrl);
    }

    [Fact]
    public void ToCourse_WrongValueType_IsNull()
    {
        var course = KitMapper.ToCourse(Node("c", (P.ClassSize, "twelve")));

        Assert.Null(course.ClassSize);
    }

    [Fact]
    public void ToCourse_ConvertibleNumericValue_IsConverted()
    {
        var course = KitMapper.ToCourse(Node("c", (P.ClassSize, 12L), (P.SeatsLeft, "5")));

        Assert.Equal(12, course.ClassSize);
        Assert.Equal(5, course.SeatsLeft);
    }

    [Fact]
    public void ToPricingPlan_NoFeatures_IsEmptyList()
    {
        var plan = KitMapper.ToPricingPlan(Node("Basic"));

        Assert.NotNull(plan.Features);
        Assert.Empty(plan.Features);
        Assert.False(plan.IsPopular);
        Assert.Equal(3, plan.SortOrder);
    }

    [Fact]
    public void ToPricingPlan_MapsPricesFeaturesAndDescription()
    {
        var plan = KitMapper.ToPricingPlan(Node("Pro",
            (P.Summary, "For teams"), (P.MonthlyPrice, 19.9m), (P.YearlyPrice, 199m), (P.Currency, "BRL"),
            (P.Features, new[] { "a", "b" }), (P.IsPopular, true), (P.CtaText, "Buy"), (P.CtaUrl, "/buy")));

        Assert.Equal("For teams", plan.Description);
        Assert.Equal(19.9m, plan.MonthlyPrice);
        Assert.Equal(199m, plan.YearlyPrice);
        Assert.Equal("BRL", plan.Currency);
        Assert.Equal(new[] { "a", "b" }, plan.Features);
        Assert.True(plan.IsPopular);
        Assert.Equal("Buy", plan.CtaText);
        Assert.Equal("/buy", plan.CtaUrl);
    }

    [Fact]
    public void ToAppConfig_FeatureFlags()
    {
        var config = KitMapper.ToAppConfig(Node("cfg",
            (P.FeatureFlags, new[] { "offline", "push" }), (P.IosStoreUrl, "https://ios"),
            (P.MinimumAndroidVersion, "9.0")));

        Assert.Equal(new[] { "offline", "push" }, config.FeatureFlags);
        Assert.Equal("https://ios", config.IosStoreUrl);
        Assert.Equal("9.0", config.MinimumAndroidVersion);
        Assert.Null(config.AndroidStoreUrl);
        Assert.Null(config.MinimumIosVersion);
    }

    [Fact]
    public void ToTestimonial_MissingQuote_IsEmptyString()
    {
        Assert.Equal(string.Empty, KitMapper.ToTestimonial(Node("Ana")).Quote);
    }

    [Fact]
    public void ToTestimonial_MissingAuthorName_FallsBackToNodeName()
    {
        var t = KitMapper.ToTestimonial(Node("Ana Souza"));

        Assert.Equal("Ana Souza", t.AuthorName);
    }

    [Fact]
    public void ToTestimonial_MapsEveryProperty()
    {
        var t = KitMapper.ToTestimonial(Node("n",
            (P.Quote, "Great"), (P.AuthorName, "Ana"), (P.AuthorRole, "CEO"), (P.Kind, "Customer"), (P.Photo, "/media/a.jpg")));

        Assert.Equal(("Great", "Ana", "CEO", "Customer", "/media/a.jpg"),
            (t.Quote, t.AuthorName, t.AuthorRole, t.Kind, t.PhotoUrl));
    }

    [Fact]
    public void ToChangelogEntry_MissingValues_FallBack()
    {
        var e = KitMapper.ToChangelogEntry(Node("Release notes"));

        Assert.Equal(string.Empty, e.Version);
        Assert.Equal("Release notes", e.Title);
        Assert.Null(e.Body);
        Assert.Null(e.ReleaseDate);
    }

    [Fact]
    public void ToChangelogEntry_MapsEveryProperty()
    {
        var date = new DateTime(2026, 12, 1);
        var e = KitMapper.ToChangelogEntry(Node("Name",
            (P.Version, "1.2.0"), (P.Body, "<p>x</p>"), (P.ReleaseDate, date)));

        Assert.Equal("1.2.0", e.Version);
        Assert.Equal("Name", e.Title);
        Assert.Equal("<p>x</p>", e.Body);
        Assert.Equal(date, e.ReleaseDate);
    }

    [Fact]
    public void ToCaseStudyAndArticle_MapEveryProperty()
    {
        var date = new DateTime(2026, 5, 5);
        var cs = KitMapper.ToCaseStudy(Node("Acme", (P.Industry, "Retail"), (P.Summary, "s"), (P.Image, "/i.jpg")));
        var a = KitMapper.ToArticle(Node("Post", (P.Summary, "s"), (P.Image, "/i.jpg"), (P.PublishDate, date)));

        Assert.Equal(("Acme", "/node/", "Retail", "s", "/i.jpg"), (cs.Name, cs.Url, cs.Industry, cs.Summary, cs.ImageUrl));
        Assert.Equal(("Post", "s", "/i.jpg", (DateTime?)date), (a.Name, a.Summary, a.ImageUrl, a.PublishDate));
    }
}
