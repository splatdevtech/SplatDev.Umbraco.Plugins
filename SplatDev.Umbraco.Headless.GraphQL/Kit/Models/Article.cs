namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record Article(Guid Key, string Name, string? Url, string? Summary, string? ImageUrl, DateTime? PublishDate);
