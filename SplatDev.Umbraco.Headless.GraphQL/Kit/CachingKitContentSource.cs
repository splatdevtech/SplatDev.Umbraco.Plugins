using System.Collections.Concurrent;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>
/// Scoped per request: each (document type, culture) is read from the tree once, however many fields or
/// aliases ask for it, and the language list once. Sibling fields can resolve in parallel on the same
/// scoped instance, so every read goes through a <see cref="Lazy{T}"/> in a concurrent dictionary.
/// </summary>
public sealed class CachingKitContentSource : IKitContentSource
{
    private readonly IKitContentSource _inner;
    private readonly ConcurrentDictionary<(string Alias, string Culture), Lazy<IReadOnlyList<KitNode>>> _nodes = new();
    private readonly Lazy<IReadOnlyList<string>> _cultures;
    private readonly Lazy<string> _defaultCulture;

    public CachingKitContentSource(IKitContentSource inner)
    {
        ArgumentNullException.ThrowIfNull(inner);
        _inner = inner;
        _cultures = new Lazy<IReadOnlyList<string>>(inner.GetCultures, LazyThreadSafetyMode.ExecutionAndPublication);
        _defaultCulture = new Lazy<string>(inner.GetDefaultCulture, LazyThreadSafetyMode.ExecutionAndPublication);
    }

    public IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture) =>
        _nodes.GetOrAdd(
            (contentTypeAlias.ToLowerInvariant(), culture.ToLowerInvariant()),
            _ => new Lazy<IReadOnlyList<KitNode>>(() => _inner.GetNodes(contentTypeAlias, culture), LazyThreadSafetyMode.ExecutionAndPublication))
        .Value;

    public IReadOnlyList<string> GetCultures() => _cultures.Value;

    public string GetDefaultCulture() => _defaultCulture.Value;
}
