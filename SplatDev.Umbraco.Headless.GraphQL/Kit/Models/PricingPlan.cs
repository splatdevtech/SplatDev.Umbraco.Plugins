using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitPricingPlan")]
public sealed record PricingPlan(Guid Key, string Name, string? Description, decimal? MonthlyPrice, decimal? YearlyPrice, string? Currency, IReadOnlyList<string> Features, bool IsPopular, string? CtaText, string? CtaUrl, int SortOrder);
