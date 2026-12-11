using SplatDev.Umbraco.Themes.Base.Composers;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

public class BaseAssetsTests
{
    [Fact]
    public void EmbeddedCoreAndLitBundles_ArePresent()
    {
        var names = typeof(ThemesBaseAssets).Assembly.GetManifestResourceNames();

        names.Should().Contain(n => n.EndsWith("App_Plugins.ThemesBase.dist.core.js"));
        names.Should().Contain(n => n.EndsWith("lit.js"));
    }

    [Fact]
    public void FileProvider_ServesCoreJs()
    {
        var provider = ThemesBaseAssets.CreateFileProvider();

        provider.Should().NotBeNull();
        provider!.GetFileInfo("/App_Plugins/ThemesBase/dist/core.js").Exists.Should().BeTrue();
    }
}
