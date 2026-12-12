using System.Text.Json;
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
        var fromImportMap = SdPage.ImportMapEntries.Values.Select(v => v.Split('?')[0]);
        var paths = fromLayout.Concat(fromImportMap).Distinct().ToArray();

        paths.Should().Contain("/App_Plugins/ThemesBase/dist/core.js")
            .And.Contain("/App_Plugins/ThemesBase/dist/lit.js");
        foreach (var path in paths)
        {
            provider!.GetFileInfo(path).Exists.Should().BeTrue(because: $"{path} must be embedded and served");
        }
    }

    [Fact]
    public void ImportMap_IsValidJson_WithAllSpecifiers()
    {
        var json = SdPage.ImportMapJson();

        json.Should().NotContain("<");
        using var doc = JsonDocument.Parse(json);
        var imports = doc.RootElement.GetProperty("imports");
        var lit = "/App_Plugins/ThemesBase/dist/lit.js";
        foreach (var spec in new[]
                 {
                     "lit", "lit/decorators.js", "lit/directives/class-map.js",
                     "lit/directives/style-map.js", "lit/directives/if-defined.js",
                     "lit/directives/repeat.js",
                 })
        {
            imports.GetProperty(spec).GetString().Should().StartWith(lit);
        }

        imports.GetProperty("@splatdev/themes-core").GetString()
            .Should().StartWith("/App_Plugins/ThemesBase/dist/core.js");
    }

    [Fact]
    public void AssetVersion_IsUrlSafe()
    {
        SdPage.AssetVersion.Should().MatchRegex(@"^[0-9A-Za-z.\-]+$");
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
    public void Layout_HtmlRaw_OnlyForBrandTokensAndImportMap()
    {
        var raws = Regex.Matches(LayoutSource(), @"Html\.Raw\(([^)]*)\)").Select(m => m.Groups[1].Value).ToArray();

        raws.Should().OnlyContain(arg => arg.Contains("brandCss") || arg.Contains("SdPage.ImportMapJson"));
    }

    [Fact]
    public void Yaml_DeclaresSdBrandSettings()
    {
        using var stream = BaseAssembly.GetManifestResourceStream("SplatDev.Umbraco.Themes.Base.Config.umbraco.yml")!;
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
}
