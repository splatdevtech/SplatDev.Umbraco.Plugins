using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit.Models;

/// <remarks>Prefixed so it does not clash with the type the upstream type module generates for a document type (named after its alias).</remarks>
[GraphQLName("SplatKitCourse")]
public sealed record Course(Guid Key, string Name, string? Url, string? Category, string? Summary, string? ImageUrl, DateTime? StartDate, int? DurationHours, string? Format, int? ClassSize, int? SeatsLeft, string? EnrolUrl);
