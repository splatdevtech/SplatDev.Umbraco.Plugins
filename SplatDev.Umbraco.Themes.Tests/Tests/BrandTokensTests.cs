using Moq;
using SplatDev.Umbraco.Themes.Base.Rendering;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors.ValueConverters;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public class BrandTokensTests
{
    private static string Render(params (string Key, string? Value)[] values) =>
        BrandTokens.Render(values.ToDictionary(v => v.Key, v => v.Value));

    [Fact]
    public void ValidHex_WithoutHash_IsNormalised()
    {
        Render(("brandPrimary", "8056D1")).Should().Contain("--sd-color-primary:#8056D1");
    }

    [Fact]
    public void ShortHex_WithHash_IsKept()
    {
        Render(("brandInk", "#fff")).Should().Be(":root{--sd-color-ink:#fff}");
    }

    [Fact]
    public void AllColourKeys_MapToTheirTokens()
    {
        var css = Render(
            ("brandPrimary", "#111111"),
            ("brandAccent", "#222222"),
            ("brandInk", "#333333"),
            ("brandSurface", "#444444"));

        css.Should().Contain("--sd-color-primary:#111111")
            .And.Contain("--sd-color-accent:#222222")
            .And.Contain("--sd-color-ink:#333333")
            .And.Contain("--sd-color-surface:#444444");
    }

    [Fact]
    public void StyleBreakout_IsDropped()
    {
        Render(("brandPrimary", "#fff}</style><script>")).Should().Be("");
    }

    [Theory]
    [InlineData("#12345")]
    [InlineData("red")]
    [InlineData("#fff ")]
    [InlineData("#ffff")]
    public void InvalidHex_IsDropped(string value)
    {
        Render(("brandAccent", value)).Should().Be("");
    }

    [Theory]
    [InlineData("brandPrimary", "#fff\n")]
    [InlineData("fontBody", "Inter\n")]
    [InlineData("radius", "8px\n")]
    public void TrailingNewline_IsDropped(string key, string value)
    {
        Render((key, value)).Should().Be("");
    }

    [Fact]
    public void FontWithSemicolon_IsDropped()
    {
        Render(("fontBody", "Inter;color:red")).Should().Be("");
    }

    [Theory]
    [InlineData("Inter\"")]
    [InlineData("Inter'")]
    [InlineData("Inter}")]
    [InlineData("")]
    public void FontWithUnsafeCharacters_IsDropped(string value)
    {
        Render(("fontDisplay", value)).Should().Be("");
    }

    [Fact]
    public void Font_IsQuotedWithFallback()
    {
        Render(("fontDisplay", "Space Grotesk"))
            .Should().Contain("--sd-font-display:\"Space Grotesk\", serif");
    }

    [Fact]
    public void BodyFont_FallsBackToSansSerif()
    {
        Render(("fontBody", "Inter")).Should().Contain("--sd-font-body:\"Inter\", sans-serif");
    }

    [Fact]
    public void Radius_RejectsUnits()
    {
        Render(("radius", "8vh")).Should().Be("");
        Render(("radius", "8px")).Should().Contain("--sd-radius:8px");
        Render(("radius", "1rem")).Should().Contain("--sd-radius:1rem");
    }

    [Fact]
    public void Empty_ReturnsEmptyString()
    {
        BrandTokens.Render(new Dictionary<string, string?>()).Should().Be("");
        Render(("brandPrimary", null), ("radius", "  ")).Should().Be("");
    }

    [Fact]
    public void UnknownKeys_AreIgnored()
    {
        Render(("evil", "#fff"), ("brandPrimary", "#000")).Should().Be(":root{--sd-color-primary:#000}");
    }

    [Fact]
    public void ValidAndInvalid_OnlyValidEmitted()
    {
        var css = Render(("brandPrimary", "#8056D1"), ("brandAccent", "javascript:"), ("radius", "12px"));

        css.Should().Be(":root{--sd-color-primary:#8056D1;--sd-radius:12px}");
    }

    // ── FromContent ──────────────────────────────────────────────────────────

    private static IPublishedContent Content(params (string Alias, object? Value)[] props)
    {
        var mock = new Mock<IPublishedContent>();
        mock.Setup(c => c.GetProperty(It.IsAny<string>())).Returns((IPublishedProperty?)null);
        foreach (var (alias, value) in props)
        {
            var prop = new Mock<IPublishedProperty>();
            prop.Setup(p => p.Alias).Returns(alias);
            prop.Setup(p => p.GetValue(It.IsAny<string?>(), It.IsAny<string?>())).Returns(value);
            mock.Setup(c => c.GetProperty(alias)).Returns(prop.Object);
        }

        return mock.Object;
    }

    [Fact]
    public void FromContent_Null_ReturnsEmpty()
    {
        BrandTokens.FromContent(null).Should().BeEmpty();
    }

    [Fact]
    public void FromContent_ReadsOnlyPresentAliases()
    {
        var values = BrandTokens.FromContent(Content(("brandPrimary", "#8056D1"), ("radius", "8px")));

        values.Should().HaveCount(2);
        values["brandPrimary"].Should().Be("#8056D1");
        values["radius"].Should().Be("8px");
    }

    [Fact]
    public void FromContent_PickedColor_UsesColourNotLabel()
    {
        var values = BrandTokens.FromContent(
            Content(("brandAccent", new ColorPickerValueConverter.PickedColor("#e94560", "Accent"))));

        values["brandAccent"].Should().Be("#e94560");
    }

    [Fact]
    public void FromContent_JsonColour_UsesValue()
    {
        var values = BrandTokens.FromContent(
            Content(("brandInk", "{\"value\":\"#333333\",\"label\":\"Dark\"}")));

        values["brandInk"].Should().Be("#333333");
    }

    [Fact]
    public void FromContent_EyeDropperLowercaseHex_PassesThroughAndRenders()
    {
        var values = BrandTokens.FromContent(Content(("brandSurface", "#8056d1")));

        values["brandSurface"].Should().Be("#8056d1");
        BrandTokens.Render(values).Should().Be(":root{--sd-color-surface:#8056d1}");
    }

    [Theory]
    [InlineData("0.5rem")]
    [InlineData("12px")]
    [InlineData("1.125rem")]
    public void Radius_AcceptsWholeAndFractionalPxOrRem(string value)
    {
        Render(("radius", value)).Should().Be($":root{{--sd-radius:{value}}}");
    }

    [Theory]
    [InlineData(".5rem")]
    [InlineData("1.2345rem")]
    [InlineData("8vh")]
    [InlineData("0.5")]
    [InlineData("1.rem")]
    public void Radius_RejectsMalformedFractions(string value)
    {
        Render(("radius", value)).Should().Be("");
    }

    [Theory]
    [InlineData("\u0668px")] // Arabic-Indic digit: \d would accept it, [0-9] does not
    [InlineData("123px")]
    public void Radius_OnlyAsciiDigits(string value)
    {
        Render(("radius", value)).Should().Be("");
    }

    [Fact]
    public void FromContent_FeedsRender()
    {
        var css = BrandTokens.Render(BrandTokens.FromContent(Content(
            ("brandPrimary", new ColorPickerValueConverter.PickedColor("8056D1", "Brand")),
            ("fontDisplay", "Space Grotesk"))));

        css.Should().Be(":root{--sd-color-primary:#8056D1;--sd-font-display:\"Space Grotesk\", serif}");
    }
}
