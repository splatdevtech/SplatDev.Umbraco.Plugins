using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using global::Umbraco.Cms.Core;
using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.PropertyEditors.ValueConverters;
using global::Umbraco.Cms.Core.Routing;
using P = SplatDev.Umbraco.Headless.GraphQL.Kit.KitContentTypes.Props;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

/// <summary>URLs are absolute and carry the requested culture; values are read per property variation.</summary>
public class KitNodeReaderTests
{
    private const string Culture = "pt-BR";

    private readonly Mock<IPublishedUrlProvider> _urls = new();

    private static Mock<IPublishedContentType> Type(string alias, ContentVariation variation)
    {
        var type = new Mock<IPublishedContentType>();
        type.SetupGet(t => t.Alias).Returns(alias);
        type.SetupGet(t => t.Variations).Returns(variation);
        return type;
    }

    private static Mock<IPublishedContent> Content(string alias, ContentVariation variation, Guid? key = null, PublishedItemType itemType = PublishedItemType.Content)
    {
        var content = new Mock<IPublishedContent>();
        content.SetupGet(c => c.Key).Returns(key ?? Guid.NewGuid());
        content.SetupGet(c => c.Name).Returns("Invariant name");
        content.SetupGet(c => c.ItemType).Returns(itemType);
        content.SetupGet(c => c.ContentType).Returns(Type(alias, variation).Object);
        content.SetupGet(c => c.Cultures).Returns(new Dictionary<string, PublishedCultureInfo>
        {
            [Culture] = new(Culture, "Nome", "nome", DateTime.MinValue),
        });
        content.Setup(c => c.GetProperty(It.IsAny<string>())).Returns((IPublishedProperty?)null);
        return content;
    }

    private static void WithProperty(Mock<IPublishedContent> content, string alias, ContentVariation variation, Func<string?, object?> valueFor)
    {
        var propertyType = new Mock<IPublishedPropertyType>();
        propertyType.SetupGet(t => t.Variations).Returns(variation);
        var property = new Mock<IPublishedProperty>();
        property.SetupGet(p => p.Alias).Returns(alias);
        property.SetupGet(p => p.PropertyType).Returns(propertyType.Object);
        property.Setup(p => p.HasValue(It.IsAny<string?>(), It.IsAny<string?>())).Returns<string?, string?>((c, _) => valueFor(c) is not null);
        property.Setup(p => p.GetValue(It.IsAny<string?>(), It.IsAny<string?>())).Returns<string?, string?>((c, _) => valueFor(c));
        content.Setup(c => c.GetProperty(alias)).Returns(property.Object);
    }

    private KitNode Read(Mock<IPublishedContent> content, string alias) =>
        new KitNodeReader(_urls.Object).Read(content.Object, alias, Culture);

    [Fact]
    public void NodeUrl_IsAbsolute_InTheRequestedCulture()
    {
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        _urls.Setup(u => u.GetUrl(content.Object, UrlMode.Absolute, Culture, null)).Returns("https://site.example/pt/curso/");

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("https://site.example/pt/curso/", node.Url);
        Assert.Equal("Nome", node.Name);
    }

    [Fact]
    public void ContentPicker_IsAbsolute_InTheRequestedCulture()
    {
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        var picked = Content("page", ContentVariation.Culture);
        WithProperty(content, P.EnrolUrl, ContentVariation.Nothing, _ => picked.Object);
        _urls.Setup(u => u.GetUrl(picked.Object, UrlMode.Absolute, Culture, null)).Returns("https://site.example/pt/matricula/");

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("https://site.example/pt/matricula/", node.Values[P.EnrolUrl]);
    }

    [Fact]
    public void MediaPicker_IsAbsolute()
    {
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        var media = Content("Image", ContentVariation.Nothing, itemType: PublishedItemType.Media);
        var withCrops = new MediaWithCrops(media.Object, Mock.Of<IPublishedValueFallback>(), new ImageCropperValue());
        WithProperty(content, P.Image, ContentVariation.Nothing, _ => withCrops);
        _urls.Setup(u => u.GetMediaUrl(It.Is<IPublishedContent>(m => m.Key == media.Object.Key), UrlMode.Absolute, Culture, It.IsAny<string>(), null))
            .Returns("https://site.example/media/a.jpg");

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("https://site.example/media/a.jpg", node.Values[P.Image]);
    }

    [Fact]
    public void MultiUrlPicker_ContentLink_IsAbsolute_InTheRequestedCulture_KeepingQueryAndAnchor()
    {
        var target = Guid.NewGuid();
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        var link = new Link { Type = LinkType.Content, Udi = Udi.Create(Constants.UdiEntityType.Document, target), Url = "/enrol/?ref=kit#form" };
        WithProperty(content, P.EnrolUrl, ContentVariation.Nothing, _ => new[] { link });
        _urls.Setup(u => u.GetUrl(target, UrlMode.Absolute, Culture, null)).Returns("https://site.example/pt/matricula/");

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("https://site.example/pt/matricula/?ref=kit#form", node.Values[P.EnrolUrl]);
    }

    [Fact]
    public void MultiUrlPicker_ExternalLink_IsLeftAlone()
    {
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        WithProperty(content, P.EnrolUrl, ContentVariation.Nothing, _ => new Link { Type = LinkType.External, Url = "https://elsewhere.example/x" });

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("https://elsewhere.example/x", node.Values[P.EnrolUrl]);
    }

    [Fact]
    public void Values_UseTheCultureOnlyForCultureVariantProperties()
    {
        var content = Content(KitContentTypes.Course, ContentVariation.Culture);
        WithProperty(content, P.Category, ContentVariation.Nothing, c => c is null ? "invariant" : null);
        WithProperty(content, P.Summary, ContentVariation.Culture, c => c == Culture ? "resumo" : null);

        var node = Read(content, KitContentTypes.Course);

        Assert.Equal("invariant", node.Values[P.Category]);
        Assert.Equal("resumo", node.Values[P.Summary]);
    }
}
