using System.Reflection;
using HotChocolate;
using HotChocolate.Types;
using HotChocolate.Authorization;
using HotChocolate.Execution;
using AspNetAuthorizationOptions = Microsoft.AspNetCore.Authorization.AuthorizationOptions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Configuration;
using SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;
using global::Umbraco.Cms.Core.DependencyInjection;
using global::Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Configuration;

[ExtendObjectType(typeof(SplatDev.Umbraco.Headless.GraphQL.Properties.TypedProperties))]
public class TypedPropertiesStub
{
    public string? Stub() => null;
}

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

    private static async Task<IRequestExecutor> BuildAsync(GraphQLSettings settings, params string[] documentTypeNames)
    {
        var services = new ServiceCollection();
        services.AddSingleton(Mock.Of<IVariationContextAccessor>());
        services.AddLogging();

        if (!GraphQLSetup.HasCredentials(settings))
        {
            // The kit-only schema, exactly as Register builds it; the stand-ins are added on top.
            var kitOnly = GraphQLSetup.AddKitOnlySchema(services, settings);
            services.AddSingleton<IKitContentSource>(new FakeKitSource());
            foreach (var name in documentTypeNames)
            {
                kitOnly.AddType(new ObjectType(d => d.Name(name).Field("stub").Type<StringType>().Resolve("x")));
            }

            return await kitOnly.BuildRequestExecutorAsync();
        }

        services.AddSingleton<IKitContentSource>(new FakeKitSource());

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
        options.RequestExecutorBuilder.AddAuthorization();
        // Upstream fills TypedProperties per content type at startup from Umbraco; the bare harness has none.
        options.RequestExecutorBuilder.AddTypeExtension<TypedPropertiesStub>();
        options.RequestExecutorBuilder.AddInterfaceType<SplatDev.Umbraco.Headless.GraphQL.Common.Properties.PropertyValue>();

        // Stand-ins for the object types the upstream type module generates per document type,
        // named the way it names them: the alias with its first letter upper-cased.
        foreach (var name in documentTypeNames)
        {
            options.RequestExecutorBuilder.AddType(new ObjectType(d => d.Name(name).Field("stub").Type<StringType>().Resolve("x")));
        }

        return await options.RequestExecutorBuilder.BuildRequestExecutorAsync();
    }

    /// <summary>
    /// The upstream type module adds an object type per document type, named after its alias. Kit
    /// output types named Course, PricingPlan and so on collided with a site's own doc types (the
    /// baseline has a pricingPlan type) and stopped the site at startup; so would the kit's own
    /// kitCourse... aliases. Kit types must not share a name with any of these.
    /// </summary>
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task KitTypes_DoNotCollideWithDocumentTypeNames(bool withCredentials)
    {
        string[] docTypes =
        [
            "Course", "CaseStudy", "Article", "PricingPlan", "Testimonial", "ChangelogEntry", "AppConfig",
            "KitCourse", "KitCaseStudy", "KitArticle", "KitPricingPlan", "KitTestimonial", "KitChangelogEntry", "KitAppConfig",
        ];
        var settings = withCredentials ? new GraphQLSettings { ApiKey = Key, Secret = Secret } : new GraphQLSettings();

        var executor = await BuildAsync(settings, docTypes);

        Assert.True(executor.Schema.QueryType.Fields.ContainsField("pricingPlans"));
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
    public void UpstreamGenericQueries_CarryAuthorizePolicy()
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

    private static (ServiceProvider Provider, UHeadlessOptions Options) Configured(GraphQLSettings settings)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        var umbraco = new Mock<IUmbracoBuilder>();
        umbraco.SetupGet(b => b.Services).Returns(services);
        var options = new UHeadlessOptions
        {
            RequestExecutorBuilder = services.AddGraphQLServer(),
            UmbracoBuilder = umbraco.Object,
        };
        GraphQLSetup.Configure(options, settings);
        return (services.BuildServiceProvider(), options);
    }

    private static string? PolicyOf(Type queryType) =>
        (string?)queryType.GetField("PolicyName", BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy)?.GetRawConstantValue();

    private static IEnumerable<Type> UpstreamQueries(string ns) =>
        typeof(UHeadlessOptions).Assembly.GetTypes().Where(t =>
            t.IsClass && !t.IsAbstract && t.Namespace == ns && typeof(IGraphQLQuery).IsAssignableFrom(t));

    [Fact]
    public void WithCredentials_RegistersContentAndMediaQueriesAndNoMemberQueries()
    {
        var (provider, _) = Configured(new GraphQLSettings { ApiKey = Key, Secret = Secret });
        var policies = provider.GetRequiredService<IOptions<AspNetAuthorizationOptions>>().Value;

        var expected = UpstreamQueries("SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems")
            .Concat(UpstreamQueries("SplatDev.Umbraco.Headless.GraphQL.Defaults.MediaItems")).ToList();
        Assert.Equal(10, expected.Count);
        Assert.Equal(expected.OrderBy(t => t.Name), GraphQLSetup.GenericQueryTypes(true).OrderBy(t => t.Name));

        // ApplyConfiguration of each registered query adds its policy: that is what Configure actually did.
        foreach (var type in expected)
        {
            Assert.NotNull(policies.GetPolicy(PolicyOf(type)!));
        }

        var members = UpstreamQueries("SplatDev.Umbraco.Headless.GraphQL.Defaults.Members").ToList();
        Assert.NotEmpty(members);
        foreach (var type in members)
        {
            Assert.Null(policies.GetPolicy(PolicyOf(type)!));
        }

    }

    /// <summary>
    /// With credentials the upstream type module builds a GraphQL type for every document type and maps
    /// each property through the property map, falling back to the DEFAULT mapping. Without AddDefaults
    /// that mapping is missing and the site fails to start on the first unmapped editor (found live on the
    /// baseline). Without credentials the type module is not registered at all (RegistrationTests).
    /// </summary>
    [Fact]
    public void PropertyMap_ResolvesAnUnmappedEditor_WithCredentials()
    {
        var (_, options) = Configured(new GraphQLSettings { ApiKey = Key, Secret = Secret });

        var name = options.PropertyMap.GetPropertyTypeName("anyType", "anyProperty", "Some.Unmapped.Editor");

        Assert.False(string.IsNullOrEmpty(name));
    }

    [Fact]
    public void Configure_WithoutCredentials_Throws() =>
        Assert.Throws<InvalidOperationException>(() => Configured(new GraphQLSettings()));

    [Fact]
    public void NoCredentials_RegistersNoGenericQueries()
    {
        var (services, _) = RegistrationTests.Register(new GraphQLSettings());
        var provider = services.BuildServiceProvider();
        var policies = provider.GetRequiredService<IOptions<AspNetAuthorizationOptions>>().Value;

        Assert.Empty(GraphQLSetup.GenericQueryTypes(false));
        foreach (var ns in new[] { "ContentItems", "MediaItems", "Members" })
        {
            foreach (var type in UpstreamQueries("SplatDev.Umbraco.Headless.GraphQL.Defaults." + ns))
            {
                Assert.Null(policies.GetPolicy(PolicyOf(type)!));
            }
        }
    }

    [Fact]
    public async Task WithCredentials_SchemaHasContentMediaAndKitFieldsButNoMemberFields()
    {
        var executor = await BuildAsync(new GraphQLSettings { ApiKey = Key, Secret = Secret });
        var query = executor.Schema.QueryType;

        string[] expected =
        [
            "contentAtRoot", "contentByContentType", "contentByGuid", "contentById", "contentByRoute", "contentByTag",
            "mediaAtRoot", "mediaByContentType", "mediaByGuid", "mediaById",
            "courses",
        ];
        Assert.All(expected, name => Assert.True(query.Fields.ContainsField(name), name));
        Assert.DoesNotContain(query.Fields, f => f.Name.StartsWith("member", StringComparison.OrdinalIgnoreCase)
            || f.Name.StartsWith("findMember", StringComparison.OrdinalIgnoreCase));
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

    /// <summary>
    /// Ruling R10: member data is never exposed. With credentials upstream's MemberPicker property type
    /// exists and its <c>members</c> field is guarded by a policy that a token can satisfy; the package
    /// replaces that policy with one nothing satisfies, whatever claims the token carries.
    /// </summary>
    [Theory]
    [InlineData(SplatDev.Umbraco.Headless.GraphQL.Defaults.Properties.MemberPicker.ClaimValue)]
    [InlineData(SplatDev.Umbraco.Headless.GraphQL.Defaults.Members.DefaultClaimValues.GlobalMemberRead)]
    public async Task WithCredentials_MemberPickerMembers_AreDeniedWhateverTheToken(string scope)
    {
        var (provider, _) = Configured(new GraphQLSettings { ApiKey = Key, Secret = Secret });
        var authorization = provider.GetRequiredService<Microsoft.AspNetCore.Authorization.IAuthorizationService>();
        var user = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(
            [new System.Security.Claims.Claim(SplatDev.Umbraco.Headless.GraphQL.Defaults.Authorization.DefaultClaims.UHeadlessScope, scope)],
            SplatDev.Umbraco.Headless.GraphQL.Defaults.Authorization.DefaultAuthenticationSchemes.UHeadless));

        var result = await authorization.AuthorizeAsync(user, null, SplatDev.Umbraco.Headless.GraphQL.Defaults.Properties.MemberPicker.PolicyName);

        Assert.False(result.Succeeded);
    }

    [Fact]
    public async Task WithCredentials_ContentPolicy_StillGrantsItsScope()
    {
        // Control for the test above: the same harness does let a scoped token through another policy.
        var (provider, _) = Configured(new GraphQLSettings { ApiKey = Key, Secret = Secret });
        var authorization = provider.GetRequiredService<Microsoft.AspNetCore.Authorization.IAuthorizationService>();
        var user = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(
            [new System.Security.Claims.Claim(SplatDev.Umbraco.Headless.GraphQL.Defaults.Authorization.DefaultClaims.UHeadlessScope,
                SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems.DefaultClaimValues.GlobalContentRead)],
            SplatDev.Umbraco.Headless.GraphQL.Defaults.Authorization.DefaultAuthenticationSchemes.UHeadless));

        var result = await authorization.AuthorizeAsync(user, null, PolicyOf(typeof(ContentByRouteQuery))!);

        Assert.True(result.Succeeded);
    }
}
