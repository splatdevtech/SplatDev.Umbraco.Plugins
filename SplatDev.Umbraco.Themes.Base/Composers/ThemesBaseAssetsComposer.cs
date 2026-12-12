using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Umbraco.Cms.Core.Composing;
using SplatDev.Umbraco.Themes.Base.Rendering;
using Umbraco.Cms.Core.DependencyInjection;

namespace SplatDev.Umbraco.Themes.Base.Composers;

/// <summary>
/// Serves the shared Lit runtime (App_Plugins/ThemesBase/dist) straight out of the assembly.
/// There is no backoffice extension, so no manifest reader is registered.
/// </summary>
public sealed class ThemesBaseAssetsComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddOptions<StaticFileOptions>()
            .Configure<IWebHostEnvironment>((options, env) =>
            {
                // Before the provider check: harmless when nothing is embedded, and it keeps a
                // stale core.js from importing a chunks/state-<oldhash>.js removed by an upgrade.
                ThemesBaseAssets.AddNoCacheForEntryModules(options);

                var embedded = ThemesBaseAssets.CreateFileProvider();
                if (embedded is null)
                {
                    return;
                }

                // Compose, never replace: a null FileProvider means "fall back to the web
                // root", so assigning ours directly would unmount wwwroot for the whole site.
                options.FileProvider = new CompositeFileProvider(
                    options.FileProvider ?? env.WebRootFileProvider,
                    embedded);
            });
    }
}

/// <summary>Locates this assembly's embedded App_Plugins content.</summary>
public static class ThemesBaseAssets
{
    private static readonly System.Reflection.Assembly Assembly = typeof(ThemesBaseAssets).Assembly;

    /// <summary>
    /// The unhashed entry modules. Their URLs carry no version (kits import them verbatim), so
    /// browsers must revalidate them on every load; the hashed files under <c>chunks/</c> keep
    /// the default caching.
    /// </summary>
    public static bool IsEntryModule(PathString path) =>
        path.Equals(SdPage.CoreModuleUrl, StringComparison.OrdinalIgnoreCase)
        || path.Equals(SdPage.LitModuleUrl, StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Sends <c>Cache-Control: no-cache</c> for <see cref="IsEntryModule"/> paths. Chains onto
    /// any existing <see cref="StaticFileOptions.OnPrepareResponse"/> rather than replacing it:
    /// the previous delegate runs first, for every file.
    /// </summary>
    public static void AddNoCacheForEntryModules(StaticFileOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var previous = options.OnPrepareResponse;
        options.OnPrepareResponse = context =>
        {
            previous?.Invoke(context);
            if (IsEntryModule(context.Context.Request.Path))
            {
                context.Context.Response.Headers.CacheControl = "no-cache";
            }
        };
    }

    /// <summary>
    /// Builds a file provider over the embedded assets, or null when there are none.
    /// Prefers the manifest provider, falls back to the plain one, and never throws.
    /// </summary>
    public static IFileProvider? CreateFileProvider()
    {
        try
        {
            return new ManifestEmbeddedFileProvider(Assembly);
        }
        catch (InvalidOperationException)
        {
            try
            {
                return new EmbeddedFileProvider(Assembly, Assembly.GetName().Name);
            }
            catch (Exception)
            {
                return null;
            }
        }
        catch (Exception)
        {
            return null;
        }
    }
}
