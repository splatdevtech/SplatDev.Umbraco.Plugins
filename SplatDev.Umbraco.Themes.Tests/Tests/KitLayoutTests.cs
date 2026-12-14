using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Razor.Hosting;
using SplatDev.Umbraco.Themes.Base.Composers;
using SplatDev.Umbraco.Themes.Base.Rendering;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public class KitLayoutTests
{
    private static readonly Assembly BaseAssembly = typeof(ThemesBaseAssets).Assembly;

    private static string[] CompiledIdentifiers() =>
        BaseAssembly.GetCustomAttributes<RazorCompiledItemAttribute>()
            .Select(a => a.Identifier)
            .ToArray();

    private static string LayoutSource()
    {
        var assemblyDir = Path.GetDirectoryName(typeof(KitLayoutTests).Assembly.Location)!;
        var repoRoot = Path.GetFullPath(Path.Combine(assemblyDir, "..", "..", "..", ".."));
        return File.ReadAllText(Path.Combine(
            repoRoot, "SplatDev.Umbraco.Themes.Base", "Views", "SdKit", "_SdLayout.cshtml"));
    }

    [Fact]
    public void KitLayout_IsCompiledIntoBaseAssembly()
    {
        CompiledIdentifiers().Should().Contain("/Views/SdKit/_SdLayout.cshtml");
    }

    [Fact]
    public void LegacyViews_AreNotCompiled()
    {
        var ids = CompiledIdentifiers();

        ids.Should().NotContain("/Views/Home.cshtml");
        ids.Should().NotContain("/Views/Shared/_Layout.cshtml");
        ids.Should().OnlyContain(id => id.StartsWith("/Views/SdKit/"),
            because: "only the kit shell is compiled; legacy views ship as loose files");
    }

    [Fact]
    public void LayoutScriptPaths_ExistInDist()
    {
        var provider = ThemesBaseAssets.CreateFileProvider();
        provider.Should().NotBeNull();

        var fromLayout = Regex.Matches(LayoutSource(), @"/App_Plugins/ThemesBase/dist/[A-Za-z0-9_\-./]+\.js")
            .Select(m => m.Value);
        var paths = fromLayout.Concat(new[] { SdPage.CoreModuleUrl, SdPage.LitModuleUrl }).Distinct().ToArray();

        paths.Should().Contain("/App_Plugins/ThemesBase/dist/core.js")
            .And.Contain("/App_Plugins/ThemesBase/dist/lit.js");
        foreach (var path in paths)
        {
            provider!.GetFileInfo(path).Exists.Should().BeTrue(because: $"{path} must be embedded and served");
        }
    }

    [Fact]
    public void ModuleUrls_AreAbsoluteAndUnversioned()
    {
        // Kits import these exact strings; a query string would make a second module instance.
        SdPage.CoreModuleUrl.Should().Be("/App_Plugins/ThemesBase/dist/core.js");
        SdPage.LitModuleUrl.Should().Be("/App_Plugins/ThemesBase/dist/lit.js");
    }

    [Fact]
    public void Layout_LoadsCoreFromCoreModuleUrl_AndNothingElse()
    {
        var src = LayoutSource();

        src.Should().Contain("<script type=\"module\" src=\"@SdPage.CoreModuleUrl\"></script>");
        src.Should().NotContain("?v=");
        src.Should().NotContain("type=\"importmap\"",
            because: "an inline import map is blocked by any nonce-based CSP");
        var scriptSrcs = Regex.Matches(src, @"<script[^>]*\ssrc=""([^""]*)""").Select(m => m.Groups[1].Value).ToArray();
        scriptSrcs.Should().Equal("@SdPage.CoreModuleUrl");
        SdPage.CoreModuleUrl.Should().NotContain("?");
    }

    [Fact]
    public void Layout_MarksHtmlWithCultureAndGraphQL()
    {
        var src = LayoutSource();

        src.Should().Contain("data-sd-culture=").And.Contain("data-sd-graphql=");
        src.Should().Contain("<main id=\"main-content\"");
        src.Should().Contain("<sd-consent-banner");
        src.Should().Contain("<html lang=\"@culture\" data-sd-culture=\"@culture\"",
            because: "lang and data-sd-culture must come from the same resolved culture");
    }

    [Fact]
    public void Layout_BrandStyle_ComesAfterHeadSection()
    {
        // R14: a kit links its stylesheet in the head section and declares its token
        // defaults on :where(:root); the editor's brand <style> must come later to win.
        var src = LayoutSource();
        var head = src.IndexOf("RenderSectionAsync(\"head\"", StringComparison.Ordinal);
        var brand = src.IndexOf("<style>@Html.Raw(brandCss)</style>", StringComparison.Ordinal);

        head.Should().BeGreaterThan(0);
        brand.Should().BeGreaterThan(head, because: "brand values must override kit defaults");
        src.IndexOf("</head>", StringComparison.Ordinal).Should().BeGreaterThan(brand);
    }

    [Fact]
    public void Layout_ConsentBanner_IsReplaceableThroughConsentSection()
    {
        // R15: a kit renders its own localised banner, or omits it, via the consent section.
        var src = LayoutSource();

        src.Should().Contain("@if (IsSectionDefined(\"consent\"))");
        var section = src.IndexOf("RenderSectionAsync(\"consent\"", StringComparison.Ordinal);
        var elseBranch = src.IndexOf("else", section, StringComparison.Ordinal);
        var banner = src.IndexOf("<sd-consent-banner", StringComparison.Ordinal);

        section.Should().BeGreaterThan(0);
        banner.Should().BeGreaterThan(elseBranch, because: "the default banner renders only when no consent section is defined");
        Regex.Matches(src, "<sd-consent-banner").Should().HaveCount(1);
    }

    [Fact]
    public void Layout_HeaderCta_HasNoInventedFallbackText()
    {
        // R15: no English "Get started"; the CTA uses the link's title or the linked page's
        // name, and is left out when neither exists.
        var src = LayoutSource();

        src.Should().NotContain("Get started");
        src.Should().Contain("headerCtaLabel = headerCta?.Name;");
        src.Should().Contain("ContentQuery.Content(headerCta.Udi)?.Name");
        src.Should().Contain("!string.IsNullOrWhiteSpace(headerCtaLabel))");
        src.Should().Contain(">@headerCtaLabel</a>");
    }

    [Fact]
    public void Layout_Navigation_SkipsPagesWithoutATemplate()
    {
        // Kits keep routable data nodes under the root (Corporate's kitTestimonial): they have a
        // URL but no template, so they must not become menu or footer links.
        var src = LayoutSource();

        src.Should().Contain(".Where(c => c.IsVisible() && !IsHiddenFromMenu(c) && HasTemplate(c))");
        src.Should().Contain("bool HasTemplate(IPublishedContent child) => child.TemplateId is > 0;");
    }

    [Fact]
    public void Layout_HtmlRaw_OnlyForBrandTokens()
    {
        var raws = Regex.Matches(LayoutSource(), @"Html\.Raw\(([^)]*)\)").Select(m => m.Groups[1].Value).ToArray();

        raws.Should().ContainSingle().Which.Should().Be("brandCss");
    }

    [Fact]
    public void Yaml_DeclaresSdBrandSettings()
    {
        using var stream = BaseAssembly.GetManifestResourceStream("SplatDev.Umbraco.Themes.Base.Config.brand.yml")!;
        using var reader = new StreamReader(stream);
        var root = new DeserializerBuilder()
            .WithNamingConvention(CamelCaseNamingConvention.Instance)
            .IgnoreUnmatchedProperties()
            .Build()
            .Deserialize<Dictionary<object, object>>(reader.ReadToEnd());

        var brandColor = ((List<object>)root["dataTypes"]).Cast<Dictionary<object, object>>()
            .SingleOrDefault(d => (d["alias"] as string) == "sdBrandColor");
        brandColor.Should().NotBeNull(because: "brand colours need a free-hex editor, not fixed swatches");
        brandColor!["editorUiAlias"].Should().Be("Umbraco.ColorPicker.EyeDropper");
        // Yaml2Schema hands config scalars to Umbraco as strings, and the string "false" is
        // truthy to the eye dropper, so these must be absent (both default to false).
        var config = brandColor.TryGetValue("config", out var rawConfig) && rawConfig is Dictionary<object, object> c
            ? c
            : new Dictionary<object, object>();
        config.Keys.Select(k => k.ToString()).Should().NotContain(new[] { "showAlpha", "showPalette" });

        var docTypes = ((List<object>)root["documentTypes"]).Cast<Dictionary<object, object>>();
        var brand = docTypes.SingleOrDefault(d => (d["alias"] as string) == "sdBrandSettings");
        brand.Should().NotBeNull();

        var props = ((List<object>)brand!["tabs"]).Cast<Dictionary<object, object>>()
            .SelectMany(t => ((List<object>)t["properties"]).Cast<Dictionary<object, object>>())
            .ToDictionary(p => (string)p["alias"], p => (string)p["dataType"]);

        props.Keys.Should().BeEquivalentTo(
            "brandPrimary", "brandAccent", "brandInk", "brandSurface", "fontDisplay", "fontBody", "radius");
        props["brandPrimary"].Should().Be("sdBrandColor");
        props["brandAccent"].Should().Be("sdBrandColor");
        props["brandInk"].Should().Be("sdBrandColor");
        props["brandSurface"].Should().Be("sdBrandColor");
        props["fontDisplay"].Should().Be("textStringShort");
        props["fontBody"].Should().Be("textStringShort");
        props["radius"].Should().Be("textStringShort");
    }

    // A picker with no item limit returns IEnumerable<Link> for one link; Value<Link> would be
    // null and the header call to action and social links would silently disappear.
    [Fact]
    public void Layout_ReadsLinksUntyped()
    {
        var source = LayoutSource();
        source.Should().NotContain("Value<Link>");
        source.Should().Contain("IEnumerable<Link> ls => ls.FirstOrDefault()");
    }
}
