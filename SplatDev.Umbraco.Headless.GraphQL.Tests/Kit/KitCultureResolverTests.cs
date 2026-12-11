using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitCultureResolverTests
{
    private static KitCultureResolver Create(string? requestCulture, bool hasContext = true)
    {
        var source = new Mock<IKitContentSource>();
        source.Setup(s => s.GetCultures()).Returns(new[] { "en-US", "es-ES", "pt-BR" });
        source.Setup(s => s.GetDefaultCulture()).Returns("en-US");
        var accessor = new Mock<IVariationContextAccessor>();
        accessor.SetupGet(a => a.VariationContext).Returns(hasContext ? new VariationContext(requestCulture) : null);
        return new KitCultureResolver(source.Object, accessor.Object);
    }

    [Fact]
    public void Resolve_ExplicitSiteCulture_ReturnsIt() =>
        Assert.Equal("pt-BR", Create(null).Resolve("pt-BR"));

    [Fact]
    public void Resolve_IsCaseInsensitive() =>
        Assert.Equal("pt-BR", Create(null).Resolve("PT-br"));

    [Fact]
    public void Resolve_UnknownCulture_Throws()
    {
        var ex = Assert.Throws<UnknownCultureException>(() => Create(null).Resolve("fr-FR"));
        Assert.Equal("Unknown culture 'fr-FR'.", ex.Message);
    }

    [Fact]
    public void Resolve_Null_UsesRequestCulture() =>
        Assert.Equal("es-ES", Create("es-ES").Resolve(null));

    [Fact]
    public void Resolve_Null_RequestCultureNotOnSite_UsesDefault() =>
        Assert.Equal("en-US", Create("de-DE").Resolve(null));

    [Fact]
    public void Resolve_Null_NoVariationContext_UsesDefault() =>
        Assert.Equal("en-US", Create(null, hasContext: false).Resolve(null));
}
