using SplatDev.Umbraco.Themes.Corporate.Rendering;
using Umbraco.Cms.Core.Models;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

/// <summary>
/// Found live on Umbraco 17.8.2: the sample's hero, call-to-action and service links never
/// rendered. The "URL Picker" data type was created with the pre-v14 config key
/// <c>maxNumberOfItems</c>, which Umbraco 17 ignores, so the picker is unlimited, its one link
/// is read as a list and <c>Value&lt;Link&gt;</c> returned null.
/// </summary>
public class CorpContentLinkTests
{
    private static readonly Link Contact = new() { Name = "Get in touch", Url = "/contact/" };

    [Fact]
    public void A_single_link_value_is_returned()
        => CorpContent.SingleLink(Contact).Should().BeSameAs(Contact);

    [Fact]
    public void A_list_of_links_gives_its_first()
        => CorpContent.SingleLink(new List<Link> { Contact, new() { Url = "/work/" } }).Should().BeSameAs(Contact);

    [Fact]
    public void An_empty_list_gives_null()
        => CorpContent.SingleLink(new List<Link>()).Should().BeNull();

    [Theory]
    [InlineData(null)]
    [InlineData("/contact/")]
    public void Anything_else_gives_null(object? value)
        => CorpContent.SingleLink(value).Should().BeNull();

    [Fact]
    public void Views_read_links_through_LinkValue_only()
    {
        var assemblyDir = Path.GetDirectoryName(typeof(CorpContentLinkTests).Assembly.Location)!;
        var views = Path.GetFullPath(Path.Combine(assemblyDir, "..", "..", "..", "..",
            "SplatDev.Umbraco.Themes.Corporate", "Views", "CorpKit"));
        var offenders = Directory.EnumerateFiles(views, "*.cshtml", SearchOption.AllDirectories)
            .Where(f => System.IO.File.ReadAllText(f).Contains("Value<Link>"))
            .Select(Path.GetFileName);

        offenders.Should().BeEmpty();
    }
}
