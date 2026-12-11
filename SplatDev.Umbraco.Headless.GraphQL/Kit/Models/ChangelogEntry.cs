namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record ChangelogEntry(Guid Key, string Version, string Title, string? Body, DateTime? ReleaseDate);
