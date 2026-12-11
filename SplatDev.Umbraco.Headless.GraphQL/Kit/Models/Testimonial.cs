using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitTestimonial")]
public sealed record Testimonial(Guid Key, string Quote, string AuthorName, string? AuthorRole, string? Kind, string? PhotoUrl);
