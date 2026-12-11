using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Umbraco.Cms.Core.Composing;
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
