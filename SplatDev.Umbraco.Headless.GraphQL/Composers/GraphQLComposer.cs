using HotChocolate.AspNetCore;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Headless.GraphQL.Configuration;
using SplatDev.Umbraco.Headless.GraphQL.Defaults.Authorization;
using global::Umbraco.Cms.Core.Composing;
using global::Umbraco.Cms.Core.DependencyInjection;
using global::Umbraco.Cms.Web.Common.ApplicationBuilder;

namespace SplatDev.Umbraco.Headless.GraphQL.Composers;

/// <summary>Registers the GraphQL server and maps its endpoint; no host code is needed.</summary>
public sealed class GraphQLComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        var settings = builder.Config.GetSection(GraphQLSettings.SectionName).Get<GraphQLSettings>() ?? new GraphQLSettings();
        if (!settings.Enabled)
        {
            return;
        }

        if (GraphQLSetup.PartialCredentialsWarning(settings) is { } warning)
        {
            builder.BuilderLoggerFactory.CreateLogger<GraphQLComposer>().LogWarning("{Warning}", warning);
        }

        var hasCredentials = GraphQLSetup.Register(builder, settings);

        builder.Services.Configure<UmbracoPipelineOptions>(options =>
            options.AddFilter(new UmbracoPipelineFilter("SplatDevGraphQL")
            {
                Endpoints = app => app.UseEndpoints(endpoints =>
                {
                    var endpoint = endpoints.MapGraphQL(settings.Path)
                        .WithOptions(new GraphQLServerOptions { Tool = { Enable = settings.EnableIde } });

                    // Same policy as upstream MapUHeadless: anonymous requests reach the endpoint and are
                    // judged per field, so the kit fields stay open while generic fields demand a token.
                    if (hasCredentials)
                    {
                        endpoint.RequireAuthorization(policy =>
                        {
                            policy.AddAuthenticationSchemes(DefaultAuthenticationSchemes.UHeadless, DefaultAuthenticationSchemes.UHeadlessApiKey);
                            policy.AddRequirements(new AlwaysAllowAuthoriaztionRequirement());
                        });
                    }
                }),
            }));
    }
}
