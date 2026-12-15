using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Kits;
using SplatDev.Umbraco.Themes.Corporate.Composers;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.ContentEditing;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Services.OperationStatus;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

/// <summary>
/// The sample site's culture domains. Found live on a fresh Umbraco 17 site: without domains only
/// the default language is routed, so every es-ES and pt-BR sample page answered 404.
/// </summary>
public sealed class CorporateSampleDomainsTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "corp-domains-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        if (Directory.Exists(_root))
            Directory.Delete(_root, recursive: true);
    }

    private sealed class Fixture
    {
        public Mock<IDomainService> Domains { get; } = new();
        public Mock<IContentService> Content { get; } = new();
        public Mock<ILanguageService> Languages { get; } = new();
        public DomainsUpdateModel? Update { get; private set; }
        public Guid? UpdatedKey { get; private set; }
        public Guid RootKey { get; } = Guid.NewGuid();

        public Fixture(string defaultIso = "en-US", string[]? languages = null, string[]? rootTypes = null, int existingDomains = 0)
        {
            Domains.Setup(d => d.GetAllAsync(true))
                .ReturnsAsync(Enumerable.Range(0, existingDomains).Select(_ => Mock.Of<IDomain>()).ToList());
            Content.Setup(c => c.GetRootContent())
                .Returns((rootTypes ?? new[] { "corpRoot" }).Select((alias, i) => Node(alias, i == 0 ? RootKey : Guid.NewGuid())).ToList());
            Languages.Setup(l => l.GetDefaultIsoCodeAsync()).ReturnsAsync(defaultIso);
            Languages.Setup(l => l.GetAllAsync())
                .ReturnsAsync((languages ?? new[] { "en-US", "es-ES", "pt-BR" }).Select(iso => Mock.Of<ILanguage>(x => x.IsoCode == iso)).ToList());
            Domains.Setup(d => d.UpdateDomainsAsync(It.IsAny<Guid>(), It.IsAny<DomainsUpdateModel>()))
                .Callback<Guid, DomainsUpdateModel>((k, m) => { UpdatedKey = k; Update = m; })
                .ReturnsAsync(Attempt.SucceedWithStatus(DomainOperationStatus.Success, new DomainUpdateResult()));
        }

        private static IContent Node(string alias, Guid key)
        {
            var type = new Mock<ISimpleContentType>();
            type.SetupGet(t => t.Alias).Returns(alias);
            var node = new Mock<IContent>();
            node.SetupGet(n => n.ContentType).Returns(type.Object);
            node.SetupGet(n => n.Key).Returns(key);
            node.SetupGet(n => n.Name).Returns("Home");
            return node.Object;
        }

        public CorporateSampleDomains Create() =>
            new(Domains.Object, Content.Object, Languages.Object, NullLogger<CorporateSampleDomains>.Instance);

        public IEnumerable<string> Assigned => Update!.Domains.Select(d => $"{d.DomainName}={d.IsoCode}");
    }

    [Fact]
    public async Task Assigns_es_and_pt_prefixes_and_keeps_the_default_at_root()
    {
        var f = new Fixture();

        (await f.Create().AssignAsync(CancellationToken.None)).Should().Be(SampleDomainsOutcome.Assigned);

        f.UpdatedKey.Should().Be(f.RootKey);
        f.Assigned.Should().BeEquivalentTo("/es=es-ES", "/pt=pt-BR");
        f.Update!.DefaultIsoCode.Should().Be("en-US");
    }

    [Fact]
    public async Task A_non_English_default_gets_no_prefix_and_en_US_gets_en()
    {
        var f = new Fixture(defaultIso: "pt-BR");

        await f.Create().AssignAsync(CancellationToken.None);

        f.Assigned.Should().BeEquivalentTo("/en=en-US", "/es=es-ES");
        f.Update!.DefaultIsoCode.Should().Be("pt-BR");
    }

    [Fact]
    public async Task Only_languages_the_site_has()
    {
        var f = new Fixture(languages: new[] { "en-US", "es-ES" });

        await f.Create().AssignAsync(CancellationToken.None);

        f.Assigned.Should().BeEquivalentTo("/es=es-ES");
    }

    [Fact]
    public async Task Never_touches_a_site_that_has_domains()
    {
        var f = new Fixture(existingDomains: 1);

        (await f.Create().AssignAsync(CancellationToken.None)).Should().Be(SampleDomainsOutcome.SiteHasDomains);

        f.Domains.Verify(d => d.UpdateDomainsAsync(It.IsAny<Guid>(), It.IsAny<DomainsUpdateModel>()), Times.Never);
    }

    [Theory]
    [InlineData("")]
    [InlineData("corpRoot,corpRoot")]
    [InlineData("siteRoot")]
    public async Task Needs_exactly_one_corpRoot_at_the_root(string rootTypes)
    {
        var f = new Fixture(rootTypes: rootTypes.Split(',', StringSplitOptions.RemoveEmptyEntries));

        (await f.Create().AssignAsync(CancellationToken.None)).Should().Be(SampleDomainsOutcome.NotDone);

        f.Domains.Verify(d => d.UpdateDomainsAsync(It.IsAny<Guid>(), It.IsAny<DomainsUpdateModel>()), Times.Never);
    }

    [Fact]
    public async Task A_failing_domain_service_does_not_throw()
    {
        var f = new Fixture();
        f.Domains.Setup(d => d.GetAllAsync(true)).ThrowsAsync(new InvalidOperationException("boom"));

        var act = () => f.Create().AssignAsync(CancellationToken.None);

        (await act.Should().NotThrowAsync()).Which.Should().Be(SampleDomainsOutcome.NotDone);
    }

    [Fact]
    public async Task A_failed_update_is_not_done_and_does_not_throw()
    {
        var f = new Fixture();
        f.Domains.Setup(d => d.UpdateDomainsAsync(It.IsAny<Guid>(), It.IsAny<DomainsUpdateModel>()))
            .ReturnsAsync(Attempt.FailWithStatus(DomainOperationStatus.DuplicateDomainName, new DomainUpdateResult()));

        var outcome = await f.Create().AssignAsync(CancellationToken.None);

        outcome.Should().Be(SampleDomainsOutcome.NotDone, because: "a failed attempt is tried again on the next start");
    }

    private string DomainsMarker => Path.Combine(_root, "config", "themes", "corporate", "domains.done");

    private (CorporateKitStartupHandler Handler, Mock<ICorporateSampleDomains> Domains, Mock<IKitSchemaSteps> Steps) CreateHandler(
        bool sampleContent, params SampleDomainsOutcome[] outcomes)
    {
        var steps = new Mock<IKitSchemaSteps>();
        steps.Setup(s => s.GetSiteLanguageIsoCodes()).Returns(new[] { "en-US" });
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(_root);
        var installer = new KitInstaller(new YamlParser(), steps.Object, env.Object, NullLogger<KitInstaller>.Instance);
        var runtime = new Mock<IRuntimeState>();
        runtime.SetupGet(r => r.Level).Returns(RuntimeLevel.Run);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [CorporateKit.SampleContentSetting] = sampleContent ? "true" : "false" })
            .Build();
        var domains = new Mock<ICorporateSampleDomains>();
        var sequence = domains.SetupSequence(d => d.AssignAsync(It.IsAny<CancellationToken>()));
        foreach (var outcome in outcomes)
            sequence = sequence.ReturnsAsync(outcome);
        var handler = new CorporateKitStartupHandler(
            installer, runtime.Object, config, domains.Object, env.Object, NullLogger<CorporateKitStartupHandler>.Instance);
        return (handler, domains, steps);
    }

    private static Task Start(CorporateKitStartupHandler handler) =>
        handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

    [Fact]
    public async Task Handler_assigns_domains_once_after_installing_sample_content()
    {
        var (handler, domains, steps) = CreateHandler(sampleContent: true, SampleDomainsOutcome.Assigned);

        await Start(handler);
        await Start(handler);

        steps.Verify(s => s.CreateContent(It.IsAny<List<YamlContent>>()), Times.Once);
        domains.Verify(d => d.AssignAsync(It.IsAny<CancellationToken>()), Times.Once);
        System.IO.File.Exists(DomainsMarker).Should().BeTrue();
    }

    [Fact]
    public async Task Handler_retries_domains_on_a_later_start_until_they_are_done()
    {
        // The second start reports AlreadyInstalled; the domains still have to be assigned.
        var (handler, domains, _) = CreateHandler(sampleContent: true, SampleDomainsOutcome.NotDone, SampleDomainsOutcome.Assigned);

        await Start(handler);
        System.IO.File.Exists(DomainsMarker).Should().BeFalse();
        await Start(handler);
        await Start(handler);

        domains.Verify(d => d.AssignAsync(It.IsAny<CancellationToken>()), Times.Exactly(2));
        System.IO.File.Exists(DomainsMarker).Should().BeTrue();
    }

    [Fact]
    public async Task Handler_records_a_site_that_already_has_domains_and_never_asks_again()
    {
        // A user who removes the sample domains does not get them back on the next start.
        var (handler, domains, _) = CreateHandler(sampleContent: true, SampleDomainsOutcome.SiteHasDomains, SampleDomainsOutcome.Assigned);

        await Start(handler);
        await Start(handler);

        domains.Verify(d => d.AssignAsync(It.IsAny<CancellationToken>()), Times.Once);
        System.IO.File.Exists(DomainsMarker).Should().BeTrue();
    }

    [Fact]
    public async Task Handler_assigns_domains_on_a_site_installed_before_the_marker_existed()
    {
        var kitDir = Path.Combine(_root, "config", "themes", "corporate");
        Directory.CreateDirectory(kitDir);
        System.IO.File.WriteAllText(Path.Combine(_root, "config", "themes", "kit.lock"), "corporate");
        System.IO.File.WriteAllText(Path.Combine(kitDir, $"kit-{CorporateKit.SchemaVersion}.done"), "");
        var (handler, domains, steps) = CreateHandler(sampleContent: true, SampleDomainsOutcome.Assigned);

        await Start(handler);

        steps.Verify(s => s.CreateContent(It.IsAny<List<YamlContent>>()), Times.Never);
        domains.Verify(d => d.AssignAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handler_assigns_no_domains_without_sample_content()
    {
        var (handler, domains, _) = CreateHandler(sampleContent: false);

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        domains.Verify(d => d.AssignAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
