using System.Collections;
using System.Diagnostics.CodeAnalysis;
using HotChocolate;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.Routing;
using static SplatDev.Umbraco.Headless.GraphQL.Tests.Kit.KitSchema;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

/// <summary>Counts every call that reaches the real source.</summary>
internal sealed class CountingKitSource(IKitContentSource inner, int delayMs = 0) : IKitContentSource
{
    private int _cultures;
    private int _defaults;

    public Dictionary<(string, string), int> NodeCalls { get; } = new();

    public int CultureCalls => _cultures;

    public int DefaultCultureCalls => _defaults;

    public IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture)
    {
        lock (NodeCalls)
        {
            NodeCalls[(contentTypeAlias, culture)] = NodeCalls.GetValueOrDefault((contentTypeAlias, culture)) + 1;
        }

        if (delayMs > 0)
        {
            Thread.Sleep(delayMs);
        }

        return inner.GetNodes(contentTypeAlias, culture);
    }

    public IReadOnlyList<string> GetCultures()
    {
        Interlocked.Increment(ref _cultures);
        return inner.GetCultures();
    }

    public string GetDefaultCulture()
    {
        Interlocked.Increment(ref _defaults);
        return inner.GetDefaultCulture();
    }
}

/// <summary>Records every key the mapper looks up.</summary>
internal sealed class RecordingValues(IReadOnlyDictionary<string, object?> inner) : IReadOnlyDictionary<string, object?>
{
    public HashSet<string> Read { get; } = new(StringComparer.OrdinalIgnoreCase);

    public object? this[string key] { get { Read.Add(key); return inner[key]; } }

    public IEnumerable<string> Keys => throw new InvalidOperationException("enumerated");

    public IEnumerable<object?> Values => throw new InvalidOperationException("enumerated");

    public int Count => inner.Count;

    public bool ContainsKey(string key) { Read.Add(key); return inner.ContainsKey(key); }

    public bool TryGetValue(string key, [MaybeNullWhen(false)] out object? value) { Read.Add(key); return inner.TryGetValue(key, out value); }

    public IEnumerator<KeyValuePair<string, object?>> GetEnumerator() => throw new InvalidOperationException("enumerated");

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

public class KitCostTests
{
    private static FakeKitSource Source() => new FakeKitSource()
        .Add(KitContentTypes.Course, "en-US", Node("A"), Node("B"))
        .Add(KitContentTypes.Course, "pt-BR", Node("C"));

    private static async Task<IRequestExecutor> CachedSchemaAsync(CountingKitSource counting)
    {
        var services = new ServiceCollection()
            .AddSingleton(Mock.Of<IVariationContextAccessor>())
            .AddScoped<KitCultureResolver>()
            .AddScoped<IKitContentSource>(_ => new CachingKitContentSource(counting));

        return await services.AddGraphQLServer()
            .AddQueryType<HotChocolateQueryObject>()
            .AddTypeExtension<KitQuery>()
            .AddErrorFilter<KitErrorFilter>()
            .BuildRequestExecutorAsync();
    }

    [Fact]
    public async Task AliasedFields_ReadEachTypeAndCultureOncePerRequest()
    {
        var counting = new CountingKitSource(Source());
        var executor = await CachedSchemaAsync(counting);

        var result = (await executor.ExecuteAsync(
            "{ a: courses { name } b: courses { name } c: courses(first: 1) { name } d: courses(culture: \"pt-BR\") { name } }"))
            .ExpectOperationResult();

        Assert.Empty(result.Errors ?? []);
        Assert.Equal(1, counting.NodeCalls[(KitContentTypes.Course, "en-US")]);
        Assert.Equal(1, counting.NodeCalls[(KitContentTypes.Course, "pt-BR")]);
        Assert.Equal(1, counting.CultureCalls);
        Assert.True(counting.DefaultCultureCalls <= 1);
    }

    [Fact]
    public async Task Cache_IsPerRequest()
    {
        var counting = new CountingKitSource(Source());
        var executor = await CachedSchemaAsync(counting);

        await executor.ExecuteAsync("{ courses { name } }");
        await executor.ExecuteAsync("{ courses { name } }");

        Assert.Equal(2, counting.NodeCalls[(KitContentTypes.Course, "en-US")]);
    }

    [Fact]
    public async Task Cache_IsThreadSafe_ConcurrentCallersShareOneRead()
    {
        var counting = new CountingKitSource(Source(), delayMs: 50);
        var cache = new CachingKitContentSource(counting);

        var reads = await Task.WhenAll(Enumerable.Range(0, 16).Select(_ =>
            Task.Run(() => cache.GetNodes(KitContentTypes.Course, "en-US"))));

        Assert.Equal(1, counting.NodeCalls[(KitContentTypes.Course, "en-US")]);
        Assert.All(reads, r => Assert.Same(reads[0], r));
    }

    public static TheoryData<string, Func<KitNode, object>> Mappers => new()
    {
        { KitContentTypes.Course, n => KitMapper.ToCourse(n) },
        { KitContentTypes.CaseStudy, n => KitMapper.ToCaseStudy(n) },
        { KitContentTypes.Article, n => KitMapper.ToArticle(n) },
        { KitContentTypes.PricingPlan, n => KitMapper.ToPricingPlan(n) },
        { KitContentTypes.Testimonial, n => KitMapper.ToTestimonial(n) },
        { KitContentTypes.ChangelogEntry, n => KitMapper.ToChangelogEntry(n) },
        { KitContentTypes.AppConfig, n => KitMapper.ToAppConfig(n) },
    };

    /// <summary>The reader fetches exactly the aliases the mapper uses, so the two lists cannot drift.</summary>
    [Theory]
    [MemberData(nameof(Mappers))]
    public void PropertiesOf_IsExactlyWhatTheMapperReads(string alias, Func<KitNode, object> map)
    {
        var values = new RecordingValues(new Dictionary<string, object?>());

        map(new KitNode(Guid.NewGuid(), "n", "/n/", 0, values));

        Assert.Equal(values.Read.OrderBy(a => a), KitContentTypes.PropertiesOf(alias).OrderBy(a => a), StringComparer.OrdinalIgnoreCase);
    }

    [Fact]
    public void Reader_FetchesOnlyTheMappedProperties_NeverEnumeratesTheRest()
    {
        var content = new Mock<IPublishedContent>();
        var contentType = new Mock<IPublishedContentType>();
        contentType.SetupGet(t => t.Variations).Returns(ContentVariation.Nothing);
        contentType.SetupGet(t => t.Alias).Returns(KitContentTypes.Testimonial);
        content.SetupGet(c => c.ContentType).Returns(contentType.Object);
        content.SetupGet(c => c.Name).Returns("T");
        content.SetupGet(c => c.Cultures).Returns(new Dictionary<string, PublishedCultureInfo>());
        content.SetupGet(c => c.Properties).Returns(() => throw new InvalidOperationException("every property was enumerated"));
        content.Setup(c => c.GetProperty(It.IsAny<string>())).Returns((IPublishedProperty?)null);

        var node = new KitNodeReader(Mock.Of<IPublishedUrlProvider>()).Read(content.Object, KitContentTypes.Testimonial, "en-US");

        content.VerifyGet(c => c.Properties, Times.Never);
        foreach (var alias in KitContentTypes.PropertiesOf(KitContentTypes.Testimonial))
        {
            content.Verify(c => c.GetProperty(alias), Times.Once);
        }
        content.Verify(c => c.GetProperty(It.Is<string>(a => !KitContentTypes.PropertiesOf(KitContentTypes.Testimonial).Contains(a))), Times.Never);
        Assert.NotEmpty(KitContentTypes.PropertiesOf(KitContentTypes.Testimonial));
        Assert.Equal("T", node.Name);
    }
}
