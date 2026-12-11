using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitArticle")]
public sealed record Article(Guid Key, string Name, string? Url, string? Summary, string? ImageUrl, DateTime? PublishDate);
