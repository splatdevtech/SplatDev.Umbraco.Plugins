using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitChangelogEntry")]
public sealed record ChangelogEntry(Guid Key, string Version, string Title, string? Body, DateTime? ReleaseDate);
