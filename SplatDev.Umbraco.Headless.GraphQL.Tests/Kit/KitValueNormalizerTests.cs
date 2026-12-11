using SplatDev.Umbraco.Headless.GraphQL.Kit;
using Umbraco.Cms.Core.Strings;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

public class KitValueNormalizerTests
{
    private sealed class Html(string html) : IHtmlEncodedString
    {
        public string? ToHtmlString() => html;
        public override string ToString() => "wrong";
    }

    [Fact]
    public void Null_StaysNull() => Assert.Null(KitValueNormalizer.Normalize(null));

    [Fact]
    public void String_PassesThrough() => Assert.Equal("hi", KitValueNormalizer.Normalize("hi"));

    [Fact]
    public void Number_PassesThrough() => Assert.Equal(5, KitValueNormalizer.Normalize(5));

    [Fact]
    public void DateTime_PassesThrough()
    {
        var d = new DateTime(2027, 1, 2);
        Assert.Equal(d, KitValueNormalizer.Normalize(d));
    }

    [Fact]
    public void HtmlEncodedString_BecomesItsHtml() =>
        Assert.Equal("<p>x</p>", KitValueNormalizer.Normalize(new Html("<p>x</p>")));

    [Fact]
    public void AspNetHtmlString_BecomesString() =>
        Assert.Equal("<b>y</b>", KitValueNormalizer.Normalize(new Microsoft.AspNetCore.Html.HtmlString("<b>y</b>")));

    [Fact]
    public void StringArray_BecomesStringList()
    {
        var result = Assert.IsAssignableFrom<IEnumerable<string>>(KitValueNormalizer.Normalize(new[] { "a", "b" }));
        Assert.Equal(new[] { "a", "b" }, result);
    }

    [Fact]
    public void ObjectEnumerableOfStrings_BecomesStringList()
    {
        var result = Assert.IsAssignableFrom<IEnumerable<string>>(KitValueNormalizer.Normalize(new List<object> { "a", "b" }));
        Assert.Equal(new[] { "a", "b" }, result);
    }

    [Fact]
    public void EmptyEnumerable_BecomesEmptyStringList()
    {
        var result = Assert.IsAssignableFrom<IEnumerable<string>>(KitValueNormalizer.Normalize(new List<string>()));
        Assert.Empty(result);
    }
}
