using HotChocolate.Resolvers;
using SplatDev.Umbraco.Headless.GraphQL.Common.Properties;
using Umbraco.Extensions;

namespace SplatDev.Umbraco.Headless.GraphQL.Defaults.Properties;

public class Label : PropertyValue
{
    /// <summary>
    /// Gets the value of the property
    /// </summary>
    [GraphQLType(typeof(AnyType))]
    [GraphQLDescription("Gets the value of the property.")]
    public object? Value(IResolverContext resolverContext)
    {
        object? value = PublishedProperty.Value(PublishedValueFallback, resolverContext.Culture(), resolverContext.Segment(), resolverContext.Fallback());

        if (value is DateTime dateTimeValue)
        {
            return dateTimeValue == default ? null : dateTimeValue;
        }
        else
        {
            return value;
        }
    }

    public Label(CreateCommand command) : base(command)
    {
    }
}
