using HotChocolate;
using HotChocolate.Execution;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Configuration;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;
using SplatDev.Umbraco.Headless.GraphQL.TypeModules;
using global::Umbraco.Cms.Core;
using global::Umbraco.Cms.Core.DependencyInjection;
using global::Umbraco.Cms.Core.Models;
using global::Umbraco.Cms.Core.Models.PublishedContent;
using global::Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Configuration;

/// <summary>
/// Goes through <see cref="GraphQLSetup.Register"/>, the entry point the composer uses, and adds only
/// fakes of Umbraco's own services: nothing here registers a GraphQL type or query itself, so a
/// registration the package forgets shows up as a failure.
/// </summary>
public class RegistrationTests
{
    private const string Key = "0123456789abcdef0123456789abcdef";
    private const string Secret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    private static Mock<TType> ContentTypeLike<TType>(string alias, params string[] propertyAliases)
        where TType : class, IContentTypeComposition
    {
        var properties = propertyAliases.Select(a =>
        {
            var p = new Mock<IPropertyType>();
            p.SetupGet(x => x.Alias).Returns(a);
            p.SetupGet(x => x.PropertyEditorAlias).Returns(Constants.PropertyEditors.Aliases.TextBox);
            return p.Object;
        }).ToList();

        var type = new Mock<TType>();
        type.SetupGet(t => t.Alias).Returns(alias);
        type.SetupGet(t => t.CompositionPropertyTypes).Returns(properties);
        type.Setup(t => t.CompositionAliases()).Returns([]);
        return type;
    }

    /// <summary>
    /// A site whose document types are named the way the kit names its output types
    /// (<c>splatKitCourse</c> becomes <c>SplatKitCourse</c>), plus a member type.
    /// </summary>
    private static IServiceCollection SiteServices()
    {
        var contentTypes = new Mock<IContentTypeService>();
        contentTypes.Setup(s => s.GetAll()).Returns(
        [
            ContentTypeLike<IContentType>("splatKitCourse", "title").Object,
            ContentTypeLike<IContentType>("contentItem", "title").Object,
        ]);
        var mediaTypes = new Mock<IMediaTypeService>();
        mediaTypes.Setup(s => s.GetAll()).Returns([]);
        var memberTypes = new Mock<IMemberTypeService>();
        memberTypes.Setup(s => s.GetAll()).Returns([ContentTypeLike<IMemberType>("secretMember", "salary").Object]);
        var runtime = new Mock<IRuntimeState>();
        runtime.SetupGet(r => r.Level).Returns(RuntimeLevel.Run);

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(contentTypes.Object);
        services.AddSingleton(mediaTypes.Object);
        services.AddSingleton(memberTypes.Object);
        services.AddSingleton(runtime.Object);
        services.AddSingleton(Mock.Of<IVariationContextAccessor>());
        return services;
    }

    internal static (IServiceCollection Services, bool HasCredentials) Register(GraphQLSettings settings, IServiceCollection? services = null)
    {
        services ??= SiteServices();
        var umbraco = new Mock<IUmbracoBuilder>();
        umbraco.SetupGet(b => b.Services).Returns(services);
        umbraco.SetupGet(b => b.Config).Returns(new ConfigurationBuilder().Build());

        var hasCredentials = GraphQLSetup.Register(umbraco.Object, settings);

        // The real source needs Umbraco's caches; replace it after registration so the package's own
        // registration is what is being tested.
        services.AddScoped<IKitContentSource>(_ => new FakeKitSource());
        return (services, hasCredentials);
    }

    internal static async Task<IRequestExecutor> ExecutorAsync(GraphQLSettings settings, IServiceCollection? services = null)
    {
        var (registered, _) = Register(settings, services);
        return await registered.BuildServiceProvider()
            .GetRequiredService<IRequestExecutorResolver>()
            .GetRequestExecutorAsync();
    }

    [Fact]
    public async Task NoCredentials_DocumentTypeNamedLikeAKitType_DoesNotStopTheSchema()
    {
        var executor = await ExecutorAsync(new GraphQLSettings());

        Assert.True(executor.Schema.QueryType.Fields.ContainsField("courses"));
        Assert.Equal("SplatKitCourse", executor.Schema.GetType<HotChocolate.Types.ObjectType>("SplatKitCourse").Name.ToString());
    }

    [Fact]
    public async Task NoCredentials_SchemaHasNoSiteMemberOrContentTypes()
    {
        var executor = await ExecutorAsync(new GraphQLSettings());
        var names = executor.Schema.Types.Select(t => t.Name.ToString()).ToList();

        Assert.DoesNotContain("SecretMember", names);
        Assert.DoesNotContain("ISecretMember", names);
        Assert.DoesNotContain("ContentItem", names);
        Assert.DoesNotContain("PropertyValue", names);
        Assert.DoesNotContain("TypedProperties", names);
        Assert.DoesNotContain(names, n => n.Contains("Member", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void NoCredentials_RegistersNoUpstreamTypeModule()
    {
        var (services, hasCredentials) = Register(new GraphQLSettings());

        Assert.False(hasCredentials);
        Assert.DoesNotContain(services, d => d.ServiceType == typeof(UmbracoTypeModule));
    }

    [Fact]
    public async Task NoCredentials_KitFieldsAnswer()
    {
        var executor = await ExecutorAsync(new GraphQLSettings());

        var result = (await executor.ExecuteAsync("{ courses { name } testimonials { quote } appConfig { iosStoreUrl } }"))
            .ExpectOperationResult();

        Assert.Empty(result.Errors ?? []);
    }

    [Fact]
    public async Task WithCredentials_BuildsTheUpstreamSchema()
    {
        var (services, hasCredentials) = Register(new GraphQLSettings { ApiKey = Key, Secret = Secret }, SiteServicesWithoutClashes());

        Assert.True(hasCredentials);
        Assert.Contains(services, d => d.ServiceType == typeof(UmbracoTypeModule));
        var executor = await services.BuildServiceProvider()
            .GetRequiredService<IRequestExecutorResolver>().GetRequestExecutorAsync();
        Assert.True(executor.Schema.QueryType.Fields.ContainsField("contentByRoute"));
        Assert.True(executor.Schema.QueryType.Fields.ContainsField("courses"));
    }

    /// <summary>The credentialed path keeps upstream's type module, so its fakes must not clash.</summary>
    internal static IServiceCollection SiteServicesWithoutClashes()
    {
        var services = SiteServices();
        var contentTypes = new Mock<IContentTypeService>();
        contentTypes.Setup(s => s.GetAll()).Returns([ContentTypeLike<IContentType>("homePage", "title").Object]);
        services.AddSingleton(contentTypes.Object);
        return services;
    }

    private static Task<IRequestExecutor> ExecutorFor(bool withCredentials) => withCredentials
        ? ExecutorAsync(new GraphQLSettings { ApiKey = Key, Secret = Secret }, SiteServicesWithoutClashes())
        : ExecutorAsync(new GraphQLSettings());

    private static string Aliased(int count, string field = "courses { name url }") =>
        "{ " + string.Join(" ", Enumerable.Range(0, count).Select(i => $"a{i}: {field}")) + " }";

    /// <summary>Everything the kit offers, at the largest page, in one query: a real page must still fit.</summary>
    private const string AllKitFieldsAtMaxPage =
        "{ __typename courses(first: 100) { key name url category summary imageUrl startDate durationHours format classSize seatsLeft enrolUrl } "
        + "caseStudies(first: 100) { name url industry summary imageUrl } articles(first: 100) { name url summary imageUrl publishDate } "
        + "pricingPlans { name description monthlyPrice yearlyPrice currency features isPopular ctaText ctaUrl } "
        + "testimonials(first: 100) { quote authorName authorRole kind photoUrl } changelog(first: 100) { version title body releaseDate } "
        + "appConfig { iosStoreUrl androidStoreUrl minimumIosVersion minimumAndroidVersion featureFlags } }";

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AllKitFieldsAtMaxPage_AreAccepted(bool withCredentials)
    {
        var executor = await ExecutorFor(withCredentials);

        var result = (await executor.ExecuteAsync(AllKitFieldsAtMaxPage)).ExpectOperationResult();

        Assert.Empty(result.Errors ?? []);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ManyAliasedKitFields_AreRejectedBeforeAnyResolverRuns(bool withCredentials)
    {
        var executor = await ExecutorFor(withCredentials);

        // 12 x 100 is over the 1000 field-cost limit while 12 root fields are under the root-field cap,
        // so this is the cost analysis refusing it.
        var result = (await executor.ExecuteAsync(Aliased(12))).ExpectOperationResult();

        Assert.Null(result.Data);
        var error = Assert.Single(result.Errors!);
        Assert.Contains("cost", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RootFieldCap_CountsFieldsBehindFragments(bool withCredentials)
    {
        var executor = await ExecutorFor(withCredentials);
        var fields = string.Join(" ", Enumerable.Range(0, 25).Select(i => $"t{i}: __typename"));

        var result = (await executor.ExecuteAsync(
            "query { ...F ... on Query { x: __typename } } fragment F on Query { " + fields + " }")).ExpectOperationResult();

        Assert.Null(result.Data);
        Assert.Contains(result.Errors!, e => e.Code == GraphQLSetup.MaxRootFieldsCode);
    }
}
