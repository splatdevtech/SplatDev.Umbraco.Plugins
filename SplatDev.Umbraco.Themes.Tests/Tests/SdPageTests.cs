using System.Globalization;
using Microsoft.Extensions.Configuration;
using Moq;
using SplatDev.Umbraco.Themes.Base.Rendering;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public class SdPageTests
{
    private static IVariationContextAccessor Accessor(string? culture)
    {
        var mock = new Mock<IVariationContextAccessor>();
        mock.Setup(a => a.VariationContext).Returns(culture is null ? null : new VariationContext(culture));
        return mock.Object;
    }

    // CI runs with DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1, where `new CultureInfo("fr-FR")`
    // throws. SdPage only reads CurrentUICulture.Name, so a culture that reports the given
    // name is enough and works in both modes.
    private sealed class NamedCulture(string name) : CultureInfo("")
    {
        public override string Name => name;
    }

    private static T WithUiCulture<T>(string name, Func<T> act)
    {
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = name.Length == 0 ? CultureInfo.InvariantCulture : new NamedCulture(name);
            return act();
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }

    [Fact]
    public void Culture_FromVariationContext_IsExact()
    {
        WithUiCulture("fr-FR", () => SdPage.Culture(Accessor("pt-BR"))).Should().Be("pt-BR");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Culture_Missing_FallsBackToUiCulture(string? culture)
    {
        WithUiCulture("fr-FR", () => SdPage.Culture(Accessor(culture))).Should().Be("fr-FR");
    }

    [Fact]
    public void Culture_NoContextAndInvariantUi_UsesDefault()
    {
        WithUiCulture("", () => SdPage.Culture(Accessor(null))).Should().Be(SdPage.DefaultCulture);
        SdPage.DefaultCulture.Should().Be("en");
    }

    [Fact]
    public void GraphQLPath_DefaultsAndReads()
    {
        var empty = new ConfigurationBuilder().Build();
        SdPage.GraphQLPath(empty).Should().Be("/graphql");

        var set = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["SplatDev:GraphQL:Path"] = "/api/gql" })
            .Build();
        SdPage.GraphQLPath(set).Should().Be("/api/gql");
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("JavaScript:alert(1)")]
    [InlineData("  javascript:alert(1)")]
    [InlineData("java\tscript:alert(1)")]
    [InlineData("java\nscript:alert(1)")]
    [InlineData("\u0001javascript:alert(1)")]
    [InlineData("data:text/html,<script>alert(1)</script>")]
    [InlineData("DATA:text/html;base64,AAAA")]
    [InlineData("vbscript:msgbox(1)")]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void SafeHref_RejectsScriptSchemesAndBlank(string? href)
    {
        SdPage.SafeHref(href).Should().BeNull();
    }

    [Theory]
    [InlineData("https://example.com/", "https://example.com/")]
    [InlineData("/about-us", "/about-us")]
    [InlineData("  /contact ", "/contact")]
    [InlineData("mailto:hi@example.com", "mailto:hi@example.com")]
    [InlineData("#pricing", "#pricing")]
    [InlineData("/page?ref=javascript:x", "/page?ref=javascript:x")]
    public void SafeHref_KeepsOrdinaryLinks(string href, string expected)
    {
        SdPage.SafeHref(href).Should().Be(expected);
    }
}
