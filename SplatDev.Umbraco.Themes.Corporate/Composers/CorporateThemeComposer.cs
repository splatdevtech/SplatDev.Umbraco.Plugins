using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Themes.Base.Composers;
using SplatDev.Umbraco.Themes.Base.Kits;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Themes.Corporate.Composers;

/// <summary>
/// Installs the Corporate kit through Base's <see cref="KitInstaller"/> once Umbraco has started.
/// </summary>
/// <remarks>
/// Composed after <see cref="BaseThemeComposer"/> so Base's started handler is registered, and
/// therefore runs, first: <c>corpRoot</c> composes Base's <c>siteRoot</c> and
/// <c>sdBrandSettings</c>, which that handler creates.
/// </remarks>
[ComposeAfter(typeof(BaseThemeComposer))]
public sealed class CorporateThemeComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddScoped<ICorporateSampleDomains, CorporateSampleDomains>();
        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, CorporateKitStartupHandler>();
    }
}

/// <summary>What the Corporate kit asks <see cref="KitInstaller"/> to install.</summary>
public static class CorporateKit
{
    public const string KitName = "corporate";

    /// <summary>The schema's version; the install guard is <c>config/themes/corporate/kit-2.0.0.done</c>.</summary>
    public const string SchemaVersion = "2.0.0";

    public const string SchemaResource = "SplatDev.Umbraco.Themes.Corporate.Config.umbraco.yml";

    /// <summary>
    /// Embedded sample content (<c>Config/sample-content.yml</c>): a corpRoot home page with its
    /// pages, case studies, articles and testimonials in en-US, es-ES and pt-BR. Installed at most
    /// once, and only when <see cref="SampleContentSetting"/> is true.
    /// </summary>
    public const string SampleContentResource = "SplatDev.Umbraco.Themes.Corporate.Config.sample-content.yml";

    /// <summary>Set to <c>true</c> to install the sample content. Off when unset.</summary>
    public const string SampleContentSetting = "SplatDev:Themes:Corporate:SampleContent";

    /// <summary>
    /// True only for a value <see cref="bool.TryParse(string?, out bool)"/> reads as true. Anything
    /// else (unset, "yes", "1") is false rather than an exception at startup.
    /// </summary>
    public static bool InstallSampleContent(IConfiguration configuration) =>
        bool.TryParse(configuration[SampleContentSetting], out var install) && install;

    public static KitInstallOptions CreateOptions(IConfiguration configuration) => new(
        KitName,
        typeof(CorporateKit).Assembly,
        SchemaResource,
        SampleContentResource,
        InstallSampleContent(configuration),
        SchemaVersion);
}

/// <summary>
/// Installs the Corporate kit on <see cref="UmbracoApplicationStartedNotification"/>.
/// <see cref="KitInstaller"/> never throws, so a failed install leaves the site running and is
/// retried on the next start. When the install created the sample content, the sample root gets
/// culture domains so its es-ES and pt-BR pages have URLs (<see cref="ICorporateSampleDomains"/>).
/// </summary>
internal sealed class CorporateKitStartupHandler : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    private readonly KitInstaller _installer;
    private readonly IRuntimeState _runtimeState;
    private readonly IConfiguration _configuration;
    private readonly ICorporateSampleDomains _sampleDomains;
    private readonly ILogger<CorporateKitStartupHandler> _logger;

    public CorporateKitStartupHandler(
        KitInstaller installer,
        IRuntimeState runtimeState,
        IConfiguration configuration,
        ICorporateSampleDomains sampleDomains,
        ILogger<CorporateKitStartupHandler> logger)
    {
        _installer = installer ?? throw new ArgumentNullException(nameof(installer));
        _runtimeState = runtimeState ?? throw new ArgumentNullException(nameof(runtimeState));
        _configuration = configuration ?? throw new ArgumentNullException(nameof(configuration));
        _sampleDomains = sampleDomains ?? throw new ArgumentNullException(nameof(sampleDomains));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
    {
        // Only once Umbraco is installed and running: never during the installer or an upgrade.
        if (_runtimeState.Level != RuntimeLevel.Run)
        {
            _logger.LogInformation(
                "Corporate kit: skipping install, runtime level is {Level} (requires Run).", _runtimeState.Level);
            return;
        }

        try
        {
            var options = CorporateKit.CreateOptions(_configuration);
            var result = await _installer.InstallAsync(options, cancellationToken);
            _logger.LogInformation("Corporate kit: install result {Result}.", result);

            // Without domains Umbraco routes only the default language, so the sample's other
            // languages would have no URL. Only on the install that created the sample; the
            // assigner leaves a site that already has any domain alone.
            if (result == KitInstallResult.Installed && options.InstallSampleContent)
                await _sampleDomains.AssignAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // KitInstaller never throws, but building its options reads configuration first, outside
            // its try. An exception here would fail application startup and take the whole site
            // down, so log it and carry on; the next start tries again.
            _logger.LogError(ex, "Corporate kit: install failed; the site will continue without it.");
        }
    }
}
