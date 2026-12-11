using HotChocolate;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using Umbraco.Cms.Core.Models.PublishedContent;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Kit;

/// <summary>In-memory kit source: nodes are keyed by (alias, culture) and returned in the order given.</summary>
internal sealed class FakeKitSource : IKitContentSource
{
    private readonly Dictionary<(string Alias, string Culture), List<KitNode>> _nodes = new();

    public string[] Cultures { get; init; } = ["en-US", "pt-BR"];

    public string DefaultCulture { get; init; } = "en-US";

    public FakeKitSource Add(string alias, string culture, params KitNode[] nodes)
    {
        if (!_nodes.TryGetValue((alias, culture), out var list))
        {
            _nodes[(alias, culture)] = list = [];
        }

        list.AddRange(nodes);
        return this;
    }

    public IReadOnlyList<KitNode> GetNodes(string contentTypeAlias, string culture) =>
        _nodes.TryGetValue((contentTypeAlias, culture), out var list) ? list : [];

    public IReadOnlyList<string> GetCultures() => Cultures;

    public string GetDefaultCulture() => DefaultCulture;
}

internal static class KitSchema
{
    public static KitNode Node(string name, int sortOrder = 0, params (string Alias, object? Value)[] values) =>
        new(Guid.NewGuid(), name, "/" + name.ToLowerInvariant().Replace(' ', '-') + "/", sortOrder,
            values.ToDictionary(v => v.Alias, v => v.Value));

    public static async Task<IRequestExecutor> CreateAsync(IKitContentSource source)
    {
        var services = new ServiceCollection()
            .AddSingleton(source)
            .AddSingleton(Mock.Of<IVariationContextAccessor>())
            .AddScoped<KitCultureResolver>();

        return await services
            .AddGraphQLServer()
            .AddQueryType<HotChocolateQueryObject>()
            .AddTypeExtension<KitQuery>()
            .AddErrorFilter<KitErrorFilter>()
            .BuildRequestExecutorAsync();
    }

    public static async Task<IOperationResult> QueryAsync(IKitContentSource source, string query)
    {
        var executor = await CreateAsync(source);
        var result = await executor.ExecuteAsync(query);
        return result.ExpectOperationResult();
    }
}
