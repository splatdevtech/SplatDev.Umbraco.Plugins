namespace SplatDev.Umbraco.Headless.GraphQL.Configuration;

/// <summary>Bound from the <c>SplatDev:GraphQL</c> configuration section.</summary>
public sealed class GraphQLSettings
{
    public const string SectionName = "SplatDev:GraphQL";

    /// <summary>When false the package registers nothing and maps no endpoint.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Route the GraphQL endpoint is mapped at.</summary>
    public string Path { get; set; } = "/graphql";

    /// <summary>API key that mints tokens for the generic queries. Both this and <see cref="Secret"/> are needed to enable them.</summary>
    public string? ApiKey { get; set; }

    /// <summary>JWT signing secret.</summary>
    public string? Secret { get; set; }

    /// <summary>Serves the Banana Cake Pop IDE at the endpoint. Off by default.</summary>
    public bool EnableIde { get; set; }

    /// <summary>Deepest query the executor will run.</summary>
    public int MaxDepth { get; set; } = 10;

    /// <summary>Most root fields one operation may select, aliases and fragments included.</summary>
    public int MaxRootFields { get; set; } = 20;

    /// <summary>Highest field cost (HotChocolate cost analysis) one operation may reach. Each kit field costs 100.</summary>
    public double MaxFieldCost { get; set; } = 1000;
}
