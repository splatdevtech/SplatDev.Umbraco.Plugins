using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;

namespace SplatDev.Umbraco.Themes.Base.Kits;

public enum KitInstallResult
{
    /// <summary>The kit's schema (and sample content, if asked for) was installed.</summary>
    Installed,

    /// <summary>This schema version was installed on an earlier start; nothing was done.</summary>
    AlreadyInstalled,

    /// <summary>Another kit owns the site (<c>config/themes/kit.lock</c>); nothing was done.</summary>
    RefusedOtherKit,

    /// <summary>The install failed and was logged; it is retried on the next start.</summary>
    Failed,
}

/// <summary>
/// Installs a startup kit's embedded YAML schema and optional sample content through
/// Yaml2Schema. Each kit calls this from its own <c>UmbracoApplicationStartedNotification</c>
/// handler. Only one kit may be installed per site: the first to start installing claims
/// <c>config/themes/kit.lock</c>, even if its install then fails, and any other is refused.
/// </summary>
/// <remarks>
/// Never throws. It runs at application start, where an exception takes the whole site down,
/// so every failure is logged and reported as <see cref="KitInstallResult.Failed"/>, and no
/// guard is written so the next start tries again.
/// </remarks>
public sealed class KitInstaller
{
    private readonly YamlParser _parser;
    private readonly IKitSchemaSteps _steps;
    private readonly IHostEnvironment _hostEnvironment;
    private readonly ILogger<KitInstaller> _logger;

    public KitInstaller(
        YamlParser parser,
        IKitSchemaSteps steps,
        IHostEnvironment hostEnvironment,
        ILogger<KitInstaller> logger)
    {
        _parser = parser ?? throw new ArgumentNullException(nameof(parser));
        _steps = steps ?? throw new ArgumentNullException(nameof(steps));
        _hostEnvironment = hostEnvironment ?? throw new ArgumentNullException(nameof(hostEnvironment));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<KitInstallResult> InstallAsync(KitInstallOptions options, CancellationToken ct)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(options);
            if (string.IsNullOrWhiteSpace(options.KitName)
                || options.KitName.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0
                || options.KitName is "." or "..")
                throw new ArgumentException($"'{options.KitName}' is not a valid kit name.", nameof(options));
            if (string.IsNullOrWhiteSpace(options.SchemaVersion)
                || options.SchemaVersion.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
                throw new ArgumentException($"'{options.SchemaVersion}' is not a valid schema version.", nameof(options));

            var themesDir = Path.Combine(_hostEnvironment.ContentRootPath, "config", "themes");

            var owner = KitLock.ReadOwner(themesDir);
            if (!KitLock.Allows(owner, options.KitName))
            {
                _logger.LogError(
                    "Kit '{Kit}' was not installed: this site already has the '{Owner}' kit, and only one kit "
                    + "can be installed per site. Remove the '{Kit}' package, or start from a new site to use it.",
                    options.KitName, owner, options.KitName);
                return KitInstallResult.RefusedOtherKit;
            }

            var kitDir = Path.Combine(themesDir, options.KitName);
            var guardPath = Path.Combine(kitDir, $"kit-{options.SchemaVersion}.done");
            if (File.Exists(guardPath))
            {
                _logger.LogInformation(
                    "Kit '{Kit}' schema {Version} is already installed ('{Guard}').",
                    options.KitName, options.SchemaVersion, guardPath);
                return KitInstallResult.AlreadyInstalled;
            }

            // Claim the site before any creator runs. A kit that fails partway has already
            // written some of its schema, so the lock must stop another kit installing over
            // it; the same kit still passes Allows and retries on the next start.
            if (owner is null)
                KitLock.Claim(themesDir, options.KitName);

            _logger.LogInformation("Installing kit '{Kit}' schema {Version}.", options.KitName, options.SchemaVersion);
            Directory.CreateDirectory(kitDir);

            var schemaPath = Path.Combine(kitDir, "schema.yml");
            var schema = await SchemaInstall.ParseResourceAsync(
                _parser, options.ResourceAssembly, options.SchemaResource, schemaPath, ct);
            SchemaInstall.Run(_steps, schema, _logger);

            // Sample content is attempted at most once per schema version. Yaml2Schema creates
            // content without looking for existing nodes, so retrying a step that failed
            // partway would publish the pages it had already created a second time.
            var contentMarker = Path.Combine(kitDir, $"content-{options.SchemaVersion}.attempted");
            if (options.InstallSampleContent && options.SampleContentResource is not null && File.Exists(contentMarker))
            {
                _logger.LogInformation(
                    "Kit '{Kit}' sample content was already attempted ('{Marker}'); not creating it again.",
                    options.KitName, contentMarker);
            }
            else if (options.InstallSampleContent && options.SampleContentResource is not null)
            {
                var contentPath = Path.Combine(kitDir, "content.yml");
                var content = await SchemaInstall.ParseResourceAsync(
                    _parser, options.ResourceAssembly, options.SampleContentResource, contentPath, ct);
                if (content.Content?.Count > 0)
                {
                    _logger.LogInformation("Creating kit '{Kit}' sample content.", options.KitName);
                    File.WriteAllText(contentMarker, DateTimeOffset.UtcNow.ToString("O"));
                    _steps.CreateContent(content.Content);
                }
            }

            // The installed schema becomes the guard only once everything above has
            // succeeded, so a failed install is retried on the next start.
            File.Move(schemaPath, guardPath, overwrite: true);

            _logger.LogInformation("Kit '{Kit}' schema {Version} installed.", options.KitName, options.SchemaVersion);
            return KitInstallResult.Installed;
        }
        catch (OperationCanceledException)
        {
            _logger.LogWarning("Kit '{Kit}' install was cancelled; it will be retried on the next start.", options?.KitName);
            return KitInstallResult.Failed;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Kit '{Kit}' failed to install; the site will continue without it. It will be retried on the next start.",
                options?.KitName);
            return KitInstallResult.Failed;
        }
    }
}
