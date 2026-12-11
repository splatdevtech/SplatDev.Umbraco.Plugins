using SplatDev.Umbraco.Headless.GraphQL.Kit;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitPublishFilterTests
{
    [Theory]
    [InlineData(false, true, true)]
    [InlineData(false, false, false)]
    [InlineData(true, true, true)]
    [InlineData(true, false, false)]
    public void IsVisible_RequiresPublished_ForInvariantAndVariant(bool varies, bool published, bool expected) =>
        Assert.Equal(expected, KitPublishFilter.IsVisible(varies, published));
}
