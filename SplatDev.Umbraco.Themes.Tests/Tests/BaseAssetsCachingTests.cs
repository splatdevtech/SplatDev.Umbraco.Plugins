using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using SplatDev.Umbraco.Themes.Base.Composers;
using SplatDev.Umbraco.Themes.Base.Rendering;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public class BaseAssetsCachingTests
{
    private static HttpContext Serve(StaticFileOptions options, string path)
    {
        var http = new DefaultHttpContext();
        http.Request.Path = path;
        options.OnPrepareResponse(new StaticFileResponseContext(http, new NotFoundFileInfo("x")));
        return http;
    }

    [Theory]
    [InlineData(SdPage.CoreModuleUrl)]
    [InlineData(SdPage.LitModuleUrl)]
    public void EntryModules_AreNoCache(string path)
    {
        var options = new StaticFileOptions();
        ThemesBaseAssets.AddNoCacheForEntryModules(options);

        Serve(options, path).Response.Headers.CacheControl.ToString().Should().Be("no-cache");
    }

    [Theory]
    [InlineData("/App_Plugins/ThemesBase/dist/chunks/state-CxhrYE5D.js")]
    [InlineData("/css/site.css")]
    public void OtherFiles_KeepDefaultCaching(string path)
    {
        var options = new StaticFileOptions();
        ThemesBaseAssets.AddNoCacheForEntryModules(options);

        Serve(options, path).Response.Headers.CacheControl.Should().BeEmpty();
    }

    [Fact]
    public void ChainsOntoTheExistingDelegate_ForEveryFile()
    {
        var calls = new List<string>();
        var options = new StaticFileOptions
        {
            OnPrepareResponse = ctx =>
            {
                calls.Add(ctx.Context.Request.Path.Value!);
                ctx.Context.Response.Headers["X-Previous"] = "ran";
            },
        };

        ThemesBaseAssets.AddNoCacheForEntryModules(options);
        var core = Serve(options, SdPage.CoreModuleUrl);
        var other = Serve(options, "/css/site.css");

        calls.Should().Equal(SdPage.CoreModuleUrl, "/css/site.css");
        core.Response.Headers["X-Previous"].ToString().Should().Be("ran");
        core.Response.Headers.CacheControl.ToString().Should().Be("no-cache");
        other.Response.Headers["X-Previous"].ToString().Should().Be("ran");
    }
}
