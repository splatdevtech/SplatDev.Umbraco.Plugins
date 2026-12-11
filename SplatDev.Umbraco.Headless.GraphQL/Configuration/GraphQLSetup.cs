using HotChocolate.Execution.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Headless.GraphQL.Kit;

namespace SplatDev.Umbraco.Headless.GraphQL.Configuration;

/// <summary>Decides what the GraphQL schema exposes, and to whom.</summary>
public static class GraphQLSetup
{
    private const int MinSecretLength = 64;
    private const int MinApiKeyLength = 32;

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
    /// Without credentials only the anonymous kit fields are registered; the generic content, media and
    /// member queries are never added. With credentials they are added, each guarded by its own policy.
    /// </summary>
    public static void Configure(UHeadlessOptions options, GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(settings);

        if (HasCredentials(settings))
        {
            options.AddAuth(new UHeadlessAuthorizationOptions
            {
                ApiKey = settings.ApiKey!,
                Secret = settings.Secret!,
            }).AddDefaults().AddQuery<KitQuery>();
        }
        else
        {
            options.DisableAuthorization = true;
            options.AddQuery<KitQuery>();
        }

        ConfigureExecutor(options.RequestExecutorBuilder, settings);
    }

    /// <summary>Limits and error handling shared by both modes.</summary>
    public static void ConfigureExecutor(IRequestExecutorBuilder builder, GraphQLSettings settings)
    {
        ArgumentNullException.ThrowIfNull(builder);
        ArgumentNullException.ThrowIfNull(settings);

        builder
            .AddMaxExecutionDepthRule(settings.MaxDepth)
            .AddErrorFilter<KitErrorFilter>()
            .ModifyRequestOptions(r => r.IncludeExceptionDetails = false);
    }
}
