namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record Testimonial(Guid Key, string Quote, string AuthorName, string? AuthorRole, string? Kind, string? PhotoUrl);
