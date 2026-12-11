using System.Reflection;
using HotChocolate;
using HotChocolate.Authorization;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Configuration;
using SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;
using global::Umbraco.Cms.Core.DependencyInjection;
using global::Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Configuration;

public class GraphQLSetupTests
{
    private const string Key = "0123456789abcdef0123456789abcdef";
    private const string Secret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    [Theory]
    [InlineData(null, null)]
    [InlineData("", Secret)]
    [InlineData(Key, "")]
    [InlineData(null, Secret)]
    public void HasCredentials_FalseWhenEitherMissing(string? apiKey, string? secret) =>
        Assert.False(GraphQLSetup.HasCredentials(new GraphQLSettings { ApiKey = apiKey, Secret = secret }));

    [Fact]
    public void HasCredentials_True_WhenBoth() =>
        Assert.True(GraphQLSetup.HasCredentials(new GraphQLSettings { ApiKey = Key, Secret = Secret }));

    [Fact]
    public void HasCredentials_ShortSecret_Throws()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            GraphQLSetup.HasCredentials(new GraphQLSettings { ApiKey = Key, Secret = new string('s', 63) }));
        Assert.Equal("SplatDev:GraphQL:Secret must be at least 64 characters.", ex.Message);
    }

    [Fact]
    public void HasCredentials_64CharSecret_Passes() =>
        Assert.True(GraphQLSetup.HasCredentials(new GraphQLSettings { ApiKey = Key, Secret = new string('s', 64) }));

    [Fact]
    public void HasCredentials_ShortApiKey_Throws() =>
        Assert.Throws<InvalidOperationException>(() =>
            GraphQLSetup.HasCredentials(new GraphQLSettings { ApiKey = new string('k', 31), Secret = Secret }));

    private static async Task<IRequestExecutor> BuildAsync(GraphQLSettings settings)
    {
        var services = new ServiceCollection();
        services.AddSingleton<IKitContentSource>(new FakeKitSource());
        services.AddSingleton(Mock.Of<IVariationContextAccessor>());

        var umbraco = new Mock<IUmbracoBuilder>();
        umbraco.SetupGet(b => b.Services).Returns(services);

        var options = new UHeadlessOptions
        {
            RequestExecutorBuilder = services.AddGraphQLServer(),
            UmbracoBuilder = umbraco.Object,
        };

        // The same entry point the composer uses; nothing here re-implements the decision.
        GraphQLSetup.Configure(options, settings);
        options.RequestExecutorBuilder.AddQueryType<HotChocolateQueryObject>();

        return await options.RequestExecutorBuilder.BuildRequestExecutorAsync();
    }

    [Fact]
    public async Task NoCredentials_SchemaHasKitFieldsButNoGenericFields()
    {
        var executor = await BuildAsync(new GraphQLSettings());
        var query = executor.Schema.QueryType;

        Assert.True(query.Fields.ContainsField("courses"));
        Assert.False(query.Fields.ContainsField("contentByRoute"));
        Assert.False(query.Fields.ContainsField("contentByContentType"));
        Assert.False(query.Fields.ContainsField("contentById"));
        Assert.False(query.Fields.ContainsField("contentAtRoot"));
    }

    [Fact]
    public void WithCredentials_GenericFieldsCarryAuthorizePolicy()
    {
        var assembly = typeof(UHeadlessOptions).Assembly;
        var queryTypes = assembly.GetTypes()
            .Where(t => t.IsClass && !t.IsAbstract
                && t.Namespace is "SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems"
                    or "SplatDev.Umbraco.Headless.GraphQL.Defaults.MediaItems"
                    or "SplatDev.Umbraco.Headless.GraphQL.Defaults.Members"
                && typeof(IGraphQLQuery).IsAssignableFrom(t))
            .ToList();
        Assert.NotEmpty(queryTypes);

        var offenders = new List<string>();
        foreach (var type in queryTypes)
        {
            // Resolvers are the public instance methods that are not ignored by the schema.
            var resolvers = type.GetMethods(BindingFlags.Public | BindingFlags.Instance)
                .Where(m => m.GetCustomAttribute<GraphQLIgnoreAttribute>() is null
                    && m.DeclaringType != typeof(object)
                    && !m.IsSpecialName);
            foreach (var method in resolvers)
            {
                // Overrides inherit the attribute from the generic base declaration.
                var authorize = method.GetCustomAttributes<AuthorizeAttribute>(inherit: true).FirstOrDefault()
                    ?? method.GetBaseDefinition().GetCustomAttribute<AuthorizeAttribute>();
                if (authorize is null || string.IsNullOrWhiteSpace(authorize.Policy))
                {
                    offenders.Add($"{type.Name}.{method.Name}");
                }
            }
        }

        Assert.Empty(offenders);
    }

    [Fact]
    public async Task DepthAboveMax_IsRejected()
    {
        var executor = await BuildAsync(new GraphQLSettings { MaxDepth = 3 });

        var result = (await executor.ExecuteAsync(
            "{ __schema { types { fields { type { ofType { name } } } } } }")).ExpectOperationResult();

        Assert.NotNull(result.Errors);
        Assert.NotEmpty(result.Errors!);
        Assert.Null(result.Data);
    }
}
