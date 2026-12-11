using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using global::Umbraco.Cms.Core;
using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitPublishFilterTests
{
    private const string Path = "-1,1050,1060";

    private static IPublishedContent Node(ContentVariation variation, Func<string?, bool> isPublished)
    {
        var type = new Mock<IPublishedContentType>();
        type.SetupGet(t => t.Variations).Returns(variation);
        var content = new Mock<IPublishedContent>();
        content.SetupGet(c => c.ContentType).Returns(type.Object);
        content.SetupGet(c => c.Path).Returns(Path);
        content.Setup(c => c.IsPublished(It.IsAny<string?>())).Returns(isPublished);
        return content.Object;
    }

    private static IPublicAccessService Access(bool isProtected)
    {
        var access = new Mock<IPublicAccessService>();
        access.Setup(a => a.IsProtected(It.IsAny<string>())).Returns(Attempt<PublicAccessEntry?>.Fail());
        if (isProtected)
        {
            // Umbraco checks every id on the path, so a rule on an ancestor protects the node too.
            access.Setup(a => a.IsProtected(Path)).Returns(Attempt.Succeed<PublicAccessEntry?>(null));
        }

        return access.Object;
    }

    [Theory]
    [InlineData(true, true)]
    [InlineData(false, false)]
    public void Invariant_FollowsIsPublished(bool published, bool expected) =>
        Assert.Equal(expected, KitPublishFilter.IsVisible(Node(ContentVariation.Nothing, c => c is null && published), "en-US", Access(false)));

    [Theory]
    [InlineData("en-US", true)]
    [InlineData("pt-BR", false)]
    public void Variant_FollowsIsPublishedInTheCulture(string culture, bool expected) =>
        Assert.Equal(expected, KitPublishFilter.IsVisible(Node(ContentVariation.Culture, c => c == "en-US"), culture, Access(false)));

    [Theory]
    [InlineData(ContentVariation.Nothing)]
    [InlineData(ContentVariation.Culture)]
    public void PublishedButMemberProtected_IsHidden(ContentVariation variation) =>
        Assert.False(KitPublishFilter.IsVisible(Node(variation, _ => true), "en-US", Access(isProtected: true)));
}
