using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Kits;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Themes.Base.Composers;

/// <summary>
/// Composer that registers the Base Theme initialization handler and the shared
/// <see cref="KitInstaller"/> the startup kits install through.
/// </summary>
public sealed class BaseThemeComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        // Scoped, like the Yaml2Schema creators they wrap.
        builder.Services.AddScoped<IKitSchemaSteps, YamlKitSchemaSteps>();
        builder.Services.AddScoped<KitInstaller>();

        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, BaseThemeInitializationHandler>();
    }
}

/// <summary>
/// Handles <see cref="UmbracoApplicationStartedNotification"/> to install the Base Theme schema
/// from embedded YAML. Two files, each under its own <c>.done</c> guard:
/// <list type="bullet">
/// <item><c>umbraco.yml</c> — data types, document types and templates; guarded by
/// <c>umbraco.yml.done</c> as in 1.x, so an upgraded site skips it.</item>
/// <item><c>brand.yml</c> — <c>sdBrandColor</c> and <c>sdBrandSettings</c>; guarded by
/// <c>brand-2.1.0.done</c>, so it installs on every site that lacks it, 1.x upgrades included.</item>
/// </list>
/// </summary>
internal sealed class BaseThemeInitializationHandler
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    private const string ThemeFolder = "base";
    private const string UmbracoDoneFileName = "umbraco.yml.done";
    private const string BrandDoneFileName = "brand-2.1.0.done";

    private readonly YamlParser _yamlParser;
    private readonly IKitSchemaSteps _steps;
    private readonly IRuntimeState _runtimeState;
    private readonly IHostEnvironment _hostEnvironment;
    private readonly ILogger<BaseThemeInitializationHandler> _logger;

    public BaseThemeInitializationHandler(
        YamlParser yamlParser,
        IKitSchemaSteps steps,
        IRuntimeState runtimeState,
        IHostEnvironment hostEnvironment,
        ILogger<BaseThemeInitializationHandler> logger)
    {
        _yamlParser = yamlParser ?? throw new ArgumentNullException(nameof(yamlParser));
        _steps = steps ?? throw new ArgumentNullException(nameof(steps));
        _runtimeState = runtimeState ?? throw new ArgumentNullException(nameof(runtimeState));
        _hostEnvironment = hostEnvironment ?? throw new ArgumentNullException(nameof(hostEnvironment));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task HandleAsync(
        UmbracoApplicationStartedNotification notification,
        CancellationToken cancellationToken)
    {
        // Only run when Umbraco is fully installed and running — skip during installer/upgrade.
        if (_runtimeState.Level != global::Umbraco.Cms.Core.RuntimeLevel.Run)
        {
            _logger.LogInformation(
                "BaseThemeInitializationHandler: Skipping — runtime level is {Level} (requires Run).",
                _runtimeState.Level);
            return;
        }

        var themeDir = Path.Combine(
            _hostEnvironment.ContentRootPath, "config", "themes", ThemeFolder);

        // brand.yml uses umbraco.yml's data types (textStringShort), so it waits for it.
        if (!await InstallAsync(themeDir, SchemaInstall.UmbracoResource, "umbraco.yml", UmbracoDoneFileName, cancellationToken))
            return;

        await InstallAsync(themeDir, SchemaInstall.BrandResource, "brand.yml", BrandDoneFileName, cancellationToken);
    }

    /// <summary>
    /// Installs one embedded YAML unless its guard exists. Returns true when the schema is in
    /// place (installed now or earlier), false when the install failed.
    /// </summary>
    private async Task<bool> InstallAsync(
        string themeDir,
        string resourceName,
        string yamlFileName,
        string doneFileName,
        CancellationToken cancellationToken)
    {
        var yamlPath = Path.Combine(themeDir, yamlFileName);
        var donePath = Path.Combine(themeDir, doneFileName);

        if (File.Exists(donePath))
        {
            _logger.LogInformation(
                "BaseThemeInitializationHandler: {File} already installed (sentinel found at '{DonePath}'). Skipping.",
                yamlFileName, donePath);
            return true;
        }

        _logger.LogInformation("BaseThemeInitializationHandler: Installing {File}.", yamlFileName);

        try
        {
            Directory.CreateDirectory(themeDir);

            var schema = await SchemaInstall.ParseResourceAsync(
                _yamlParser, typeof(BaseThemeInitializationHandler).Assembly, resourceName, yamlPath, cancellationToken);
            SchemaInstall.Run(_steps, schema, _logger);

            // Rename the YAML to its .done sentinel so it is skipped on subsequent startups.
            File.Move(yamlPath, donePath, overwrite: true);

            _logger.LogInformation(
                "BaseThemeInitializationHandler: {File} installed; sentinel created at '{DonePath}'.",
                yamlFileName, donePath);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Log and carry on rather than rethrow. This runs from
            // UmbracoApplicationStartedNotification, so an exception here does not just
            // abandon the seeding - it fails application startup and takes the whole site
            // down, backoffice included. A theme that cannot install its schema should
            // leave the site running and say so in the log.
            //
            // Seen for real: the shipped YAML gives 'basePage' two compositions that each
            // define a 'heroImage' property, Umbraco rejects the duplicate alias with
            // InvalidCompositionException, and every other plugin on the site went down
            // with it.
            //
            // No sentinel is written, so a corrected schema still installs on next start.
            _logger.LogError(
                ex,
                "BaseThemeInitializationHandler: installing {File} failed; the site will continue "
                + "without it. It will be retried on the next start.",
                yamlFileName);
            return false;
        }
    }
}
