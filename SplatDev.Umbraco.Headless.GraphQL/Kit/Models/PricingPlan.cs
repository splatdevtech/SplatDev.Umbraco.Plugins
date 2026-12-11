namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

public sealed record PricingPlan(Guid Key, string Name, string? Description, decimal? MonthlyPrice, decimal? YearlyPrice, string? Currency, IReadOnlyList<string> Features, bool IsPopular, string? CtaText, string? CtaUrl, int SortOrder);
