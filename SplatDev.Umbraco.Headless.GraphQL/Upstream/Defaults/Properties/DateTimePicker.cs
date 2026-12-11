using HotChocolate.Resolvers;
using SplatDev.Umbraco.Headless.GraphQL.Common.Properties;
using Umbraco.Extensions;

namespace SplatDev.Umbraco.Headless.GraphQL.Defaults.Properties;

/// <summary>
/// Represents a date time property value
/// </summary>
[GraphQLDescription("Represents a date time property value.")]
public class DateTimePicker : PropertyValue
{
    /// <summary>
    /// Gets the value of the property
    /// </summary>
    [GraphQLDescription("Gets the value of the property.")]
    public DateTime? Value(IResolverContext resolverContext)
    {
        DateTime? dateTimeValue = PublishedProperty.Value<DateTime?>(PublishedValueFallback, resolverContext.Culture(), resolverContext.Segment(), resolverContext.Fallback());
        return dateTimeValue == default(DateTime) ? null : dateTimeValue;
    }

    public DateTimePicker(CreateCommand command) : base(command)
    {
    }
}
