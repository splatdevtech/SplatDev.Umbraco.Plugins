using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Moq;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Kits;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public sealed class KitInstallerTests : IDisposable
{
    private const string SchemaResource = "SplatDev.Umbraco.Themes.Tests.Fixtures.Kits.schema.yml";
    private const string ContentResource = "SplatDev.Umbraco.Themes.Tests.Fixtures.Kits.content.yml";

    private readonly string _root = Path.Combine(Path.GetTempPath(), "kit-installer-" + Guid.NewGuid().ToString("N"));
    private readonly Mock<IKitSchemaSteps> _steps = new();
    private readonly Mock<ILogger<KitInstaller>> _logger = new();
    private readonly List<string> _calls = new();

    public KitInstallerTests()
    {
        Directory.CreateDirectory(_root);
        _steps.Setup(s => s.GetSiteLanguageIsoCodes()).Returns(Array.Empty<string>());
        _steps.Setup(s => s.CreateLanguages(It.IsAny<List<YamlLanguage>>())).Callback(() => _calls.Add("languages"));
        _steps.Setup(s => s.CreateDataTypes(It.IsAny<List<YamlDataType>>())).Callback(() => _calls.Add("dataTypes"));
        _steps.Setup(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()))
            .Callback(() => _calls.Add("documentTypes"));
        _steps.Setup(s => s.CreateTemplates(It.IsAny<List<YamlTemplate>>())).Callback(() => _calls.Add("templates"));
        _steps.Setup(s => s.LinkTemplatesToDocumentTypes(It.IsAny<List<YamlDocumentType>>()))
            .Callback(() => _calls.Add("linkTemplates"));
        _steps.Setup(s => s.LinkBlockListElementTypes(It.IsAny<List<YamlDataType>>()))
            .Callback(() => _calls.Add("linkBlockLists"));
        _steps.Setup(s => s.CreateDictionaryItems(It.IsAny<List<YamlDictionaryItem>>()))
            .Callback(() => _calls.Add("dictionary"));
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>())).Callback(() => _calls.Add("content"));
    }

    public void Dispose()
    {
        try { Directory.Delete(_root, recursive: true); } catch (IOException) { }
    }

    private KitInstaller CreateInstaller()
    {
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(_root);
        return new KitInstaller(new YamlParser(), _steps.Object, env.Object, _logger.Object);
    }

    private static KitInstallOptions Options(
        string kit = "corporate",
        string? content = ContentResource,
        bool installContent = true,
        string version = "2.0.0") =>
        new(kit, typeof(KitInstallerTests).Assembly, SchemaResource, content, installContent, version);

    private string ThemesDir => Path.Combine(_root, "config", "themes");

    private int ErrorCount() => _logger.Invocations.Count(i =>
        i.Method.Name == nameof(ILogger.Log) && (LogLevel)i.Arguments[0] == LogLevel.Error);

    [Fact]
    public async Task Install_runs_steps_in_order()
    {
        var result = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().Equal(
            "languages", "dataTypes", "documentTypes", "templates",
            "linkTemplates", "linkBlockLists", "dictionary", "content");
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeTrue();
        File.ReadAllText(Path.Combine(ThemesDir, "kit.lock")).Trim().Should().Be("corporate");
    }

    [Fact]
    public async Task Second_kit_is_refused_and_installs_nothing()
    {
        Directory.CreateDirectory(ThemesDir);
        File.WriteAllText(Path.Combine(ThemesDir, "kit.lock"), "clinic");

        var result = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.RefusedOtherKit);
        _calls.Should().BeEmpty();
        ErrorCount().Should().Be(1);
        var error = _logger.Invocations.Single(i =>
            i.Method.Name == nameof(ILogger.Log) && (LogLevel)i.Arguments[0] == LogLevel.Error);
        var message = error.Arguments[2]!.ToString()!;
        message.Should().Contain("clinic").And.Contain("corporate");
        Directory.Exists(Path.Combine(ThemesDir, "corporate")).Should().BeFalse();
        File.ReadAllText(Path.Combine(ThemesDir, "kit.lock")).Should().Be("clinic");
    }

    [Fact]
    public async Task Same_kit_in_lock_proceeds()
    {
        Directory.CreateDirectory(ThemesDir);
        File.WriteAllText(Path.Combine(ThemesDir, "kit.lock"), "corporate\n");

        var result = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().NotBeEmpty();
    }

    [Fact]
    public async Task Guard_is_versioned()
    {
        var kitDir = Path.Combine(ThemesDir, "corporate");
        Directory.CreateDirectory(kitDir);
        File.WriteAllText(Path.Combine(kitDir, "kit-1.0.0.done"), "");

        var result = await CreateInstaller().InstallAsync(Options(version: "2.0.0"), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().Contain("documentTypes");
        File.Exists(Path.Combine(kitDir, "kit-2.0.0.done")).Should().BeTrue();
    }

    [Fact]
    public async Task Existing_guard_returns_already_installed()
    {
        var kitDir = Path.Combine(ThemesDir, "corporate");
        Directory.CreateDirectory(kitDir);
        File.WriteAllText(Path.Combine(kitDir, "kit-2.0.0.done"), "");

        var result = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.AlreadyInstalled);
        _calls.Should().BeEmpty();
    }

    [Fact]
    public async Task Failure_writes_no_guard_and_does_not_throw()
    {
        _steps.Setup(s => s.CreateTemplates(It.IsAny<List<YamlTemplate>>()))
            .Throws(new InvalidOperationException("boom"));

        var act = async () => await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        (await act.Should().NotThrowAsync()).Which.Should().Be(KitInstallResult.Failed);
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeFalse();
        File.ReadAllText(Path.Combine(ThemesDir, "kit.lock")).Should().Be("corporate",
            because: "a partial install still owns the site, so no other kit installs over it");
        _calls.Should().NotContain("content");
        ErrorCount().Should().Be(1);
    }

    [Fact]
    public async Task Failed_kit_still_blocks_another_kit()
    {
        _steps.Setup(s => s.CreateTemplates(It.IsAny<List<YamlTemplate>>()))
            .Throws(new InvalidOperationException("boom"));
        (await CreateInstaller().InstallAsync(Options(kit: "corporate"), CancellationToken.None))
            .Should().Be(KitInstallResult.Failed);
        _calls.Clear();

        var result = await CreateInstaller().InstallAsync(Options(kit: "clinic"), CancellationToken.None);

        result.Should().Be(KitInstallResult.RefusedOtherKit);
        _calls.Should().BeEmpty();
    }

    [Fact]
    public async Task Failed_kit_retries_itself()
    {
        _steps.SetupSequence(s => s.CreateTemplates(It.IsAny<List<YamlTemplate>>()))
            .Throws(new InvalidOperationException("boom"))
            .Pass();
        (await CreateInstaller().InstallAsync(Options(), CancellationToken.None))
            .Should().Be(KitInstallResult.Failed);

        (await CreateInstaller().InstallAsync(Options(), CancellationToken.None))
            .Should().Be(KitInstallResult.Installed);
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeTrue();
    }

    [Fact]
    public async Task Sample_content_is_attempted_at_most_once()
    {
        var contentCalls = 0;
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>()))
            .Callback(() => contentCalls++)
            .Throws(new InvalidOperationException("node 3 of 5 failed"));

        (await CreateInstaller().InstallAsync(Options(), CancellationToken.None))
            .Should().Be(KitInstallResult.Failed);
        File.Exists(Path.Combine(ThemesDir, "corporate", "content-2.0.0.attempted")).Should().BeTrue();

        var second = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        contentCalls.Should().Be(1, because: "retrying would publish the pages created before the failure again");
        second.Should().Be(KitInstallResult.Installed);
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeTrue();
    }

    [Theory]
    [InlineData("../2.0.0")]
    [InlineData("")]
    public async Task Invalid_schema_version_fails_without_installing(string version)
    {
        var result = await CreateInstaller().InstallAsync(Options(version: version), CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        _calls.Should().BeEmpty();
        File.Exists(Path.Combine(ThemesDir, "kit.lock")).Should().BeFalse();
    }

    [Fact]
    public async Task Missing_resource_fails_without_throwing()
    {
        var options = Options() with { SchemaResource = "No.Such.Resource.yml" };

        var result = await CreateInstaller().InstallAsync(options, CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        _calls.Should().BeEmpty();
    }

    [Theory]
    [InlineData(false, ContentResource)]
    [InlineData(true, null)]
    public async Task Sample_content_skipped_when_disabled_or_resource_null(bool installContent, string? contentResource)
    {
        var result = await CreateInstaller().InstallAsync(
            Options(content: contentResource, installContent: installContent), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().NotContain("content");
        _calls.Should().Contain("dictionary");
    }

    [Fact]
    public async Task Existing_default_language_is_kept()
    {
        // The site already runs pt-BR as its default; the kit YAML says en-US is the default.
        _steps.Setup(s => s.GetSiteLanguageIsoCodes()).Returns(new[] { "pt-BR" });
        List<YamlLanguage>? passed = null;
        _steps.Setup(s => s.CreateLanguages(It.IsAny<List<YamlLanguage>>()))
            .Callback<List<YamlLanguage>>(l => passed = l);

        var result = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        passed.Should().NotBeNull();
        passed!.Select(l => l.IsoCode).Should().BeEquivalentTo(new[] { "en-US", "es-ES" },
            because: "missing languages are added and the existing one is left alone");
        passed.Should().OnlyContain(l => !l.IsDefault && !l.Update && !l.Remove,
            because: "a kit never changes, updates or removes the site's existing default");
    }

    [Fact]
    public async Task Document_types_resolve_base_data_type_aliases()
    {
        // The fixture's 'summary' property uses textStringShort, defined only in Base's umbraco.yml.
        List<YamlDataType>? map = null;
        _steps.Setup(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDocumentType>, List<YamlDataType>>((_, d) => map = d);
        List<YamlDataType>? created = null;
        _steps.Setup(s => s.CreateDataTypes(It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDataType>>(d => created = d);

        await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        created!.Select(d => d.Alias).Should().Equal("kitText");
        map!.Select(d => d.Alias).Should().Contain(new[] { "kitText", "textStringShort", "sdBrandColor" });
    }
}
