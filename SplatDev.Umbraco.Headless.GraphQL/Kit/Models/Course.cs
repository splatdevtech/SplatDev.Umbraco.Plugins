namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record Course(Guid Key, string Name, string? Url, string? Category, string? Summary, string? ImageUrl, DateTime? StartDate, int? DurationHours, string? Format, int? ClassSize, int? SeatsLeft, string? EnrolUrl);
