using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Composers;
using SplatDev.Umbraco.Themes.Base.Kits;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public sealed class BaseBrandSchemaTests : IDisposable
{
    private static readonly Assembly BaseAssembly = typeof(KitInstaller).Assembly;

    private readonly string _root = Path.Combine(Path.GetTempPath(), "base-brand-" + Guid.NewGuid().ToString("N"));

    public BaseBrandSchemaTests() => Directory.CreateDirectory(_root);

    public void Dispose()
    {
        try { Directory.Delete(_root, recursive: true); } catch (IOException) { }
    }

    private static Dictionary<object, object> Load(string fileName)
    {
        using var stream = BaseAssembly.GetManifestResourceStream($"SplatDev.Umbraco.Themes.Base.Config.{fileName}")
            ?? throw new InvalidOperationException($"Config/{fileName} is not embedded");
        using var reader = new StreamReader(stream);
        return new DeserializerBuilder()
            .WithNamingConvention(CamelCaseNamingConvention.Instance)
            .IgnoreUnmatchedProperties()
            .Build()
            .Deserialize<Dictionary<object, object>>(reader.ReadToEnd());
    }

    private static string[] Aliases(Dictionary<object, object> root, string key) =>
        root.TryGetValue(key, out var raw) && raw is List<object> list
            ? list.Cast<Dictionary<object, object>>().Select(d => (string)d["alias"]).ToArray()
            : Array.Empty<string>();

    [Fact]
    public void Brand_yaml_holds_only_brand_types()
    {
        var brand = Load("brand.yml");

        Aliases(brand, "dataTypes").Should().Equal("sdBrandColor");
        Aliases(brand, "documentTypes").Should().Equal("sdBrandSettings");
        brand.Keys.Select(k => k.ToString()).Should().BeEquivalentTo("dataTypes", "documentTypes");
    }

    [Fact]
    public void Umbraco_yaml_no_longer_defines_them()
    {
        var umbraco = Load("umbraco.yml");

        Aliases(umbraco, "dataTypes").Should().NotContain("sdBrandColor");
        Aliases(umbraco, "documentTypes").Should().NotContain("sdBrandSettings");
        // Everything else is still there.
        Aliases(umbraco, "dataTypes").Should().Contain(new[] { "textString", "textStringShort", "navItemBlockList" });
        Aliases(umbraco, "documentTypes").Should().Contain(new[] { "basePage", "siteRoot", "homePage", "standardPage" });
    }

    private (BaseThemeInitializationHandler Handler, Mock<IKitSchemaSteps> Steps) CreateHandler()
    {
        var steps = new Mock<IKitSchemaSteps>();
        steps.Setup(s => s.GetSiteLanguageIsoCodes()).Returns(new[] { "en-US" });
        var runtime = new Mock<IRuntimeState>();
        runtime.SetupGet(r => r.Level).Returns(RuntimeLevel.Run);
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(_root);
        var handler = new BaseThemeInitializationHandler(
            new YamlParser(), steps.Object, runtime.Object, env.Object,
            NullLogger<BaseThemeInitializationHandler>.Instance);
        return (handler, steps);
    }

    private string BaseDir => Path.Combine(_root, "config", "themes", "base");

    [Fact]
    public async Task Brand_installs_when_only_legacy_done_exists()
    {
        Directory.CreateDirectory(BaseDir);
        File.WriteAllText(Path.Combine(BaseDir, "umbraco.yml.done"), "installed by 1.x");
        var (handler, steps) = CreateHandler();
        var createdDataTypes = new List<string>();
        steps.Setup(s => s.CreateDataTypes(It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDataType>>(d => createdDataTypes.AddRange(d.Select(x => x.Alias)));
        List<string>? docTypes = null;
        List<YamlDataType>? map = null;
        steps.Setup(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDocumentType>, List<YamlDataType>>((d, m) =>
            {
                docTypes = d.Select(x => x.Alias).ToList();
                map = m;
            });

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        createdDataTypes.Should().Equal("sdBrandColor");
        docTypes.Should().Equal("sdBrandSettings");
        map!.Select(d => d.Alias).Should().Contain("textStringShort",
            because: "fontDisplay, fontBody and radius use a data type defined in umbraco.yml");
        File.Exists(Path.Combine(BaseDir, "brand-2.1.0.done")).Should().BeTrue();
        File.ReadAllText(Path.Combine(BaseDir, "umbraco.yml.done")).Should().Be("installed by 1.x");
    }

    [Fact]
    public async Task Fresh_site_installs_umbraco_then_brand()
    {
        var (handler, steps) = CreateHandler();
        var docTypeBatches = new List<string[]>();
        steps.Setup(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDocumentType>, List<YamlDataType>>((d, _) => docTypeBatches.Add(d.Select(x => x.Alias).ToArray()));

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        docTypeBatches.Should().HaveCount(2);
        docTypeBatches[0].Should().Contain("siteRoot");
        docTypeBatches[1].Should().Equal("sdBrandSettings");
        File.Exists(Path.Combine(BaseDir, "umbraco.yml.done")).Should().BeTrue();
        File.Exists(Path.Combine(BaseDir, "brand-2.1.0.done")).Should().BeTrue();
        File.Exists(Path.Combine(_root, "config", "themes", "kit.lock")).Should().BeFalse(
            because: "Base is not a kit and must never claim the kit lock");
    }

    [Fact]
    public async Task Nothing_runs_when_both_guards_exist()
    {
        Directory.CreateDirectory(BaseDir);
        File.WriteAllText(Path.Combine(BaseDir, "umbraco.yml.done"), "");
        File.WriteAllText(Path.Combine(BaseDir, "brand-2.1.0.done"), "");
        var (handler, steps) = CreateHandler();

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        steps.Verify(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()), Times.Never);
        steps.Verify(s => s.CreateDataTypes(It.IsAny<List<YamlDataType>>()), Times.Never);
    }
}
