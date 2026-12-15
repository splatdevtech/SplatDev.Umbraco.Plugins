using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using Umbraco.Cms.Core.Scoping;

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
/// <para>
/// The sample content is created inside one <see cref="ICoreScopeProvider"/> scope, so it is
/// committed whole or rolled back whole. A SQLite "database is locked" (busy or locked) error
/// is retried after 1, 2 and 4 seconds. The sample is marked as attempted
/// (<c>config/themes/&lt;kit&gt;/content.attempted</c>) once it is committed or has failed for
/// any other reason, never after a lock that outlasted the retries.
/// </para>
/// </remarks>
public sealed class KitInstaller
{
    private readonly YamlParser _parser;
    private readonly IKitSchemaSteps _steps;
    private readonly IHostEnvironment _hostEnvironment;
    private readonly ILogger<KitInstaller> _logger;
    private readonly ICoreScopeProvider? _scopeProvider;

    public KitInstaller(
        YamlParser parser,
        IKitSchemaSteps steps,
        IHostEnvironment hostEnvironment,
        ILogger<KitInstaller> logger,
        ICoreScopeProvider? scopeProvider = null)
    {
        _parser = parser ?? throw new ArgumentNullException(nameof(parser));
        _steps = steps ?? throw new ArgumentNullException(nameof(steps));
        _hostEnvironment = hostEnvironment ?? throw new ArgumentNullException(nameof(hostEnvironment));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _scopeProvider = scopeProvider;
    }

    /// <summary>Waits between retries of the sample content; replaced in tests.</summary>
    internal Func<TimeSpan, CancellationToken, Task> Delay { get; init; } = Task.Delay;

    /// <summary>The waits before each retry of a sample that hit a database lock.</summary>
    private static readonly TimeSpan[] LockRetryDelays =
        { TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(2), TimeSpan.FromSeconds(4) };

    private const string ContentMarkerName = "content.attempted";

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

            if (options.InstallSampleContent && options.SampleContentResource is not null)
                await InstallSampleContentAsync(options, kitDir, ct);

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

    /// <summary>
    /// Creates the sample content once per site. Yaml2Schema creates content without looking for
    /// existing nodes, so a second run would publish a second copy of every page: hence the
    /// marker, which does not depend on the schema version, and the check for an existing root.
    /// </summary>
    private async Task InstallSampleContentAsync(KitInstallOptions options, string kitDir, CancellationToken ct)
    {
        var marker = Path.Combine(kitDir, ContentMarkerName);
        var earlier = Directory.EnumerateFiles(kitDir, "content-*.attempted").FirstOrDefault();
        if (File.Exists(marker) || earlier is not null)
        {
            _logger.LogWarning(
                "Kit '{Kit}' sample content was already attempted ('{Marker}'); not creating it again.",
                options.KitName, File.Exists(marker) ? marker : earlier);
            return;
        }

        if (options.SampleRootTypeAlias is { Length: > 0 } rootType && _steps.HasRootContentOfType(rootType))
        {
            _logger.LogWarning(
                "Kit '{Kit}' sample content was not created: the site already has a '{RootType}' page at the root.",
                options.KitName, rootType);
            WriteMarker(marker);
            return;
        }

        var contentPath = Path.Combine(kitDir, "content.yml");
        var content = await SchemaInstall.ParseResourceAsync(
            _parser, options.ResourceAssembly, options.SampleContentResource!, contentPath, ct);
        if (!(content.Content?.Count > 0))
            return;

        for (var attempt = 0; ; attempt++)
        {
            try
            {
                _logger.LogInformation("Creating kit '{Kit}' sample content.", options.KitName);
                CreateContentInScope(content.Content);
                WriteMarker(marker);
                return;
            }
            catch (ScopeNotCompletedException)
            {
                // Rolled back by Umbraco; nothing was kept, so no marker and the next start tries again.
                _logger.LogWarning(
                    "Kit '{Kit}' sample content could not be completed (a nested scope was not completed); it was rolled back and will be tried again on the next start.",
                    options.KitName);
                throw;
            }
            catch (Exception ex) when (IsDatabaseLock(ex) && attempt < LockRetryDelays.Length)
            {
                _logger.LogWarning(
                    "Kit '{Kit}' sample content hit a database lock ({Message}); nothing was kept. Retrying in {Delay}.",
                    options.KitName, ex.Message, LockRetryDelays[attempt]);
                await Delay(LockRetryDelays[attempt], ct);
            }
            catch (Exception ex) when (IsDatabaseLock(ex))
            {
                // Rolled back and no marker: the next start tries again from scratch.
                _logger.LogWarning(
                    "Kit '{Kit}' sample content hit a database lock {Attempts} times; nothing was kept. It will be tried again on the next start.",
                    options.KitName, attempt + 1);
                throw;
            }
            catch
            {
                // A failure that is not a lock would fail the same way on every start.
                WriteMarker(marker);
                _logger.LogWarning(
                    "Kit '{Kit}' sample content failed and was rolled back; it will not be tried again ('{Marker}').",
                    options.KitName, marker);
                throw;
            }
        }
    }

    /// <summary>
    /// Runs the content step in one scope, completed only when every node was created. Disposing
    /// the scope is what commits, and a lock can surface there too, so the caller's catch wraps
    /// the disposal as well.
    /// </summary>
    private void CreateContentInScope(List<SplatDev.Umbraco.Plugins.Yaml2Schema.Models.YamlContent> content)
    {
        if (_scopeProvider is null)
        {
            _steps.CreateContent(content);
            return;
        }

        using var scope = _scopeProvider.CreateCoreScope();
        _steps.CreateContent(content);
        if (!scope.Complete())
            throw new ScopeNotCompletedException();
    }

    /// <summary>The content scope refused to complete, so Umbraco rolls it back on dispose.</summary>
    private sealed class ScopeNotCompletedException : Exception
    {
        public ScopeNotCompletedException()
            : base("The sample content scope could not be completed.") { }
    }

    private static void WriteMarker(string path) =>
        File.WriteAllText(path, DateTimeOffset.UtcNow.ToString("O"));

    /// <summary>
    /// A database lock anywhere in the exception chain: Umbraco's
    /// <see cref="global::Umbraco.Cms.Core.DistributedLocking.Exceptions.DistributedLockingTimeoutException"/>
    /// (read or write; the SQLite locking mechanism turns SQLITE_BUSY/LOCKED on a lock such as the
    /// content write lock -333 into one, with no inner exception), or a SQLite busy (5) or locked (6)
    /// error. The SQLite exception is matched by type name
    /// so Base takes no dependency on Microsoft.Data.Sqlite. The code is read from
    /// <c>SqliteErrorCode</c>: SqliteException builds its <c>DbException</c> from the message
    /// alone, so <c>DbException.ErrorCode</c> does not carry it.
    /// </summary>
    internal static bool IsDatabaseLock(Exception? exception)
    {
        for (var ex = exception; ex is not null; ex = ex.InnerException)
        {
            if (ex is global::Umbraco.Cms.Core.DistributedLocking.Exceptions.DistributedLockingTimeoutException)
                return true;
            if (ex is not System.Data.Common.DbException
                || ex.GetType().FullName != "Microsoft.Data.Sqlite.SqliteException")
                continue;
            if (ex.GetType().GetProperty("SqliteErrorCode")?.GetValue(ex) is int code && code is 5 or 6)
                return true;
        }

        return false;
    }
}
