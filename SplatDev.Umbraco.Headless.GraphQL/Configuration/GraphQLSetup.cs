using System.Reflection;
using HotChocolate.Execution.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Headless.GraphQL.Defaults.ContentItems;
using SplatDev.Umbraco.Headless.GraphQL.Defaults.MediaItems;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using global::Umbraco.Cms.Core.DependencyInjection;

namespace SplatDev.Umbraco.Headless.GraphQL.Configuration;

/// <summary>Decides what the GraphQL schema exposes, and to whom.</summary>
public static class GraphQLSetup
{
    private const int MinSecretLength = 64;
    private const int MinApiKeyLength = 32;

    /// <summary>Error code for an operation with more root fields than <see cref="GraphQLSettings.MaxRootFields"/>.</summary>
    public const string MaxRootFieldsCode = "MAX_ROOT_FIELDS_EXCEEDED";

    /// <summary>
    /// True when both an API key and a secret are configured. A secret shorter than 64 characters or an API key shorter than 32 (upstream's validation)
    /// throws rather than quietly falling back to no credentials, so a typo cannot silently change
    /// which queries exist.
    /// </summary>
    public static bool HasCredentials(GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(settings);

        if (string.IsNullOrEmpty(settings.ApiKey) || string.IsNullOrEmpty(settings.Secret))
        {
            return false;
        }

        if (settings.Secret.Length < MinSecretLength)
        {
            throw new InvalidOperationException("SplatDev:GraphQL:Secret must be at least 64 characters.");
        }

        if (settings.ApiKey.Length < MinApiKeyLength)
        {
            throw new InvalidOperationException("SplatDev:GraphQL:ApiKey must be at least 32 characters.");
        }

        return true;
    }

    /// <summary>
    /// Registers the GraphQL schema for the configured mode and returns whether credentials are set.
    /// With credentials, upstream's full schema is built (<see cref="Configure"/>). Without them only the
    /// kit schema is: upstream is not called at all, so no type is generated for any document, media or
    /// member type, and a site's own type names cannot clash with anything the package registers.
    /// </summary>
    public static bool Register(IUmbracoBuilder builder, GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(builder);
        ArgumentNullException.ThrowIfNull(settings);

        if (HasCredentials(settings))
        {
            builder.AddUHeadless(o => Configure(o, settings));
            return true;
        }

        AddKitOnlySchema(builder.Services, settings);
        return false;
    }

    /// <summary>The anonymous kit fields on their own: no upstream types, queries or policies.</summary>
    internal static IRequestExecutorBuilder AddKitOnlySchema(IServiceCollection services, GraphQLSettings settings)
    {
        KitQuery.AddServices(services);

        var builder = services.AddGraphQLServer()
            .InitializeOnStartup()
            .AddQueryType<HotChocolateQueryObject>()
            .AddTypeExtension<KitQuery>();

        ConfigureExecutor(builder, settings);
        return builder;
    }

    private static readonly MethodInfo AddQueryMethod =
        typeof(UHeadlessExtensions).GetMethod(nameof(UHeadlessExtensions.AddQuery))!;

    /// <summary>
    /// The generic upstream queries <see cref="Configure"/> registers: none without credentials; with
    /// them, every content and media query. Member queries are never registered, because no kit needs
    /// them and member data is the most sensitive in the site.
    /// </summary>
    internal static IReadOnlyList<Type> GenericQueryTypes(bool hasCredentials) => hasCredentials
        ?
        [
            typeof(ContentAtRootQuery), typeof(ContentByContentTypeQuery), typeof(ContentByGuidQuery),
            typeof(ContentByIdQuery), typeof(ContentByRouteQuery), typeof(ContentByTagQuery),
            typeof(MediaAtRootQuery), typeof(MediaByContentTypeQuery), typeof(MediaByGuidQuery),
            typeof(MediaByIdQuery),
        ]
        : [];

    /// <summary>
    /// The credentialed schema: upstream's types, the token flow, every content and media query (each
    /// guarded by its own policy) and the kit fields. The no-credentials schema is
    /// <see cref="AddKitOnlySchema"/>; this method refuses to build it.
    /// </summary>
    public static void Configure(UHeadlessOptions options, GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(settings);

        if (!HasCredentials(settings))
        {
            throw new InvalidOperationException("Configure builds the credentialed schema; without ApiKey and Secret use Register.");
        }

        options.AddAuth(new UHeadlessAuthorizationOptions
        {
            ApiKey = settings.ApiKey!,
            Secret = settings.Secret!,
        }).AddDefaults().AddQuery<KitQuery>();

        foreach (var type in GenericQueryTypes(hasCredentials: true))
        {
            AddQueryMethod.MakeGenericMethod(type).Invoke(null, [options]);
        }

        ConfigureExecutor(options.RequestExecutorBuilder, settings);
    }

    /// <summary>Limits (depth, root fields, cost) and error handling shared by both modes.</summary>
    public static void ConfigureExecutor(IRequestExecutorBuilder builder, GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(builder);
        ArgumentNullException.ThrowIfNull(settings);

        builder
            .AddMaxExecutionDepthRule(settings.MaxDepth)
            .AddValidationRule((_, _) => new MaxRootFieldsRule(settings.MaxRootFields))
            // Registered after upstream's ModifyCostOptions (which turns enforcement off), so this wins.
            // Cost defaults stay off so upstream's own queries are not repriced; the kit fields carry
            // explicit [Cost] and [ListSize] instead.
            .ModifyCostOptions(o =>
            {
                o.EnforceCostLimits = true;
                o.ApplyCostDefaults = false;
                o.MaxFieldCost = settings.MaxFieldCost;
            })
            .AddErrorFilter<KitErrorFilter>()
            .ModifyRequestOptions(r => r.IncludeExceptionDetails = false);
    }
}
