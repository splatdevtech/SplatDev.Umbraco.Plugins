using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitCaseStudy")]
public sealed record CaseStudy(Guid Key, string Name, string? Url, string? Industry, string? Summary, string? ImageUrl);
