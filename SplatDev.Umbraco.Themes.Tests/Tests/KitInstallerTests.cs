using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Moq;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Kits;
using Umbraco.Cms.Core.Scoping;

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

    private readonly List<TimeSpan> _delays = new();

    private KitInstaller CreateInstaller(ICoreScopeProvider? scopes = null)
    {
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(_root);
        return new KitInstaller(new YamlParser(), _steps.Object, env.Object, _logger.Object, scopes)
        {
            Delay = (delay, _) =>
            {
                _delays.Add(delay);
                return Task.CompletedTask;
            },
        };
    }

    private static KitInstallOptions Options(
        string kit = "corporate",
        string? content = ContentResource,
        bool installContent = true,
        string version = "2.0.0",
        string? rootType = null) =>
        new(kit, typeof(KitInstallerTests).Assembly, SchemaResource, content, installContent, version, rootType);

    private string ContentMarker => Path.Combine(ThemesDir, "corporate", "content.attempted");

    /// <summary>A scope provider whose scopes record Complete and Dispose.</summary>
    private sealed class Scopes
    {
        public Mock<ICoreScopeProvider> Provider { get; } = new();
        public int Created { get; private set; }
        public int Completed { get; private set; }
        public int Disposed { get; private set; }
        public Queue<Exception?> DisposeThrows { get; } = new();
        public bool CompleteReturns { get; set; } = true;

        public Scopes()
        {
            Provider
                .Setup(p => p.CreateCoreScope(
                    It.IsAny<System.Data.IsolationLevel>(), It.IsAny<RepositoryCacheMode>(),
                    It.IsAny<global::Umbraco.Cms.Core.Events.IEventDispatcher?>(),
                    It.IsAny<global::Umbraco.Cms.Core.Events.IScopedNotificationPublisher?>(),
                    It.IsAny<bool?>(), It.IsAny<bool>(), It.IsAny<bool>()))
                .Returns(() =>
                {
                    Created++;
                    var scope = new Mock<ICoreScope>();
                    scope.Setup(s => s.Complete()).Returns(() => { Completed++; return CompleteReturns; });
                    scope.Setup(s => s.Dispose()).Callback(() =>
                    {
                        Disposed++;
                        if (DisposeThrows.Count > 0 && DisposeThrows.Dequeue() is { } ex)
                            throw ex;
                    });
                    return scope.Object;
                });
        }
    }

    private static SqliteException Locked(int code = 5) => new("SQLite Error 5: 'database is locked'.", code);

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
        File.Exists(ContentMarker).Should().BeTrue();

        var second = await CreateInstaller().InstallAsync(Options(), CancellationToken.None);

        contentCalls.Should().Be(1, because: "retrying would publish the pages created before the failure again");
        second.Should().Be(KitInstallResult.Installed);
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeTrue();
    }

    [Fact]
    public async Task Sample_marker_does_not_depend_on_the_schema_version()
    {
        // A 2.0.x that bumps its schema version must not create a second sample tree.
        (await CreateInstaller().InstallAsync(Options(version: "2.0.0"), CancellationToken.None))
            .Should().Be(KitInstallResult.Installed);
        File.Exists(ContentMarker).Should().BeTrue();
        _calls.Clear();

        (await CreateInstaller().InstallAsync(Options(version: "2.0.1"), CancellationToken.None))
            .Should().Be(KitInstallResult.Installed);

        _calls.Should().Contain("documentTypes").And.NotContain("content");
    }

    [Fact]
    public async Task A_versioned_marker_from_an_earlier_release_counts_as_attempted()
    {
        var kitDir = Path.Combine(ThemesDir, "corporate");
        Directory.CreateDirectory(kitDir);
        File.WriteAllText(Path.Combine(kitDir, "content-2.0.0.attempted"), "");

        var result = await CreateInstaller().InstallAsync(Options(version: "2.0.1"), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().NotContain("content");
    }

    [Fact]
    public async Task Sample_is_skipped_when_a_root_of_the_kit_type_exists()
    {
        _steps.Setup(s => s.HasRootContentOfType("corpRoot")).Returns(true);

        var result = await CreateInstaller().InstallAsync(Options(rootType: "corpRoot"), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().NotContain("content");
        File.Exists(ContentMarker).Should().BeTrue(because: "the site already has the kit's root, so the sample is never added later");
    }

    [Fact]
    public async Task Sample_runs_in_one_scope_completed_on_success()
    {
        var scopes = new Scopes();

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Should().Contain("content");
        scopes.Created.Should().Be(1);
        scopes.Completed.Should().Be(1);
        scopes.Disposed.Should().Be(1);
        File.Exists(ContentMarker).Should().BeTrue();
    }

    [Fact]
    public async Task A_failed_sample_is_not_completed_so_it_rolls_back()
    {
        var scopes = new Scopes();
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>())).Throws(new InvalidOperationException("boom"));

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        scopes.Completed.Should().Be(0);
        scopes.Disposed.Should().Be(1);
        _delays.Should().BeEmpty(because: "only a database lock is retried");
        File.Exists(ContentMarker).Should().BeTrue(because: "a failure that is not a lock would fail the same way on every start");
    }

    [Fact]
    public async Task A_database_lock_is_retried_in_a_new_scope()
    {
        var scopes = new Scopes();
        var attempts = 0;
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>()))
            .Callback(() => { if (++attempts == 1) throw new InvalidOperationException("save failed", Locked()); });

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        attempts.Should().Be(2);
        scopes.Created.Should().Be(2);
        scopes.Completed.Should().Be(1);
        _delays.Should().Equal(TimeSpan.FromSeconds(1));
        File.Exists(ContentMarker).Should().BeTrue();
    }

    [Fact]
    public async Task A_lock_thrown_while_committing_is_retried()
    {
        var scopes = new Scopes();
        scopes.DisposeThrows.Enqueue(Locked(6));

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        _calls.Count(c => c == "content").Should().Be(2);
        _delays.Should().Equal(TimeSpan.FromSeconds(1));
    }

    [Fact]
    public async Task A_lock_that_outlasts_the_retries_leaves_no_marker_so_the_next_start_tries_again()
    {
        var scopes = new Scopes();
        var attempts = 0;
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>()))
            .Callback(() => attempts++)
            .Throws(Locked());

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        attempts.Should().Be(4);
        _delays.Should().Equal(TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(2), TimeSpan.FromSeconds(4));
        scopes.Completed.Should().Be(0);
        File.Exists(ContentMarker).Should().BeFalse();
        File.Exists(Path.Combine(ThemesDir, "corporate", "kit-2.0.0.done")).Should().BeFalse();

        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>())).Callback(() => attempts++);
        (await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None))
            .Should().Be(KitInstallResult.Installed);
        attempts.Should().Be(5);
    }

    public static TheoryData<string> LockTimeouts => new() { "read", "write", "base" };

    private static Exception LockTimeout(string kind) => kind switch
    {
        "read" => new global::Umbraco.Cms.Core.DistributedLocking.Exceptions.DistributedReadLockTimeoutException(-333),
        "write" => new global::Umbraco.Cms.Core.DistributedLocking.Exceptions.DistributedWriteLockTimeoutException(-333),
        _ => new InvalidOperationException("save failed",
            new global::Umbraco.Cms.Core.DistributedLocking.Exceptions.DistributedWriteLockTimeoutException(-333)),
    };

    [Theory]
    [MemberData(nameof(LockTimeouts))]
    public async Task A_distributed_lock_timeout_is_retried_and_marked_only_after_the_commit(string kind)
    {
        // Umbraco's SQLite locking mechanism turns SQLITE_BUSY/LOCKED on the content write lock
        // into a DistributedLockingTimeoutException with no inner SqliteException.
        var scopes = new Scopes();
        var attempts = 0;
        var markerSeenBeforeCommit = false;
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>()))
            .Callback(() =>
            {
                markerSeenBeforeCommit |= File.Exists(ContentMarker);
                if (++attempts == 1) throw LockTimeout(kind);
            });

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Installed);
        attempts.Should().Be(2);
        markerSeenBeforeCommit.Should().BeFalse();
        _delays.Should().Equal(TimeSpan.FromSeconds(1));
        File.Exists(ContentMarker).Should().BeTrue();
    }

    [Fact]
    public async Task A_scope_that_cannot_complete_is_a_failure_without_a_marker()
    {
        var scopes = new Scopes { CompleteReturns = false };

        var result = await CreateInstaller(scopes.Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        _delays.Should().BeEmpty();
        File.Exists(ContentMarker).Should().BeFalse();
        _logger.Invocations.Any(i => i.Method.Name == nameof(ILogger.Log)
            && (LogLevel)i.Arguments[0] == LogLevel.Warning
            && i.Arguments[2].ToString()!.Contains("could not be completed")).Should().BeTrue();
    }

    [Fact]
    public async Task Other_sqlite_errors_are_not_retried()
    {
        _steps.Setup(s => s.CreateContent(It.IsAny<List<YamlContent>>())).Throws(Locked(code: 19)); // constraint

        var result = await CreateInstaller(new Scopes().Provider.Object).InstallAsync(Options(), CancellationToken.None);

        result.Should().Be(KitInstallResult.Failed);
        _delays.Should().BeEmpty();
        File.Exists(ContentMarker).Should().BeTrue();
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
