namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// A content node reduced to plain values, already converted for the requested culture.
/// Media values are absolute-path URL strings; multi-value text is an <see cref="IEnumerable{T}"/> of string.
/// </summary>
public sealed record KitNode(
    Guid Key,
    string Name,
    string? Url,
    int SortOrder,
    IReadOnlyDictionary<string, object?> Values);
