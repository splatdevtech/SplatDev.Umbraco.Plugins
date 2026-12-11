using HotChocolate;
using HotChocolate.Language;
using HotChocolate.Validation;

namespace SplatDev.Umbraco.Headless.GraphQL.Configuration;

/// <summary>
/// Refuses an operation with more than <c>max</c> root fields, counting aliases separately and following
/// fragment spreads and inline fragments, so <c>{ a: courses b: courses … }</c> cannot multiply one POST
/// into hundreds of tree walks however the fields are wrapped.
/// </summary>
internal sealed class MaxRootFieldsRule(int max) : IDocumentValidatorRule
{
    public ushort Priority => ushort.MaxValue;

    public bool IsCacheable => true;

    public void Validate(IDocumentValidatorContext context, DocumentNode document)
    {
        var fragments = document.Definitions.OfType<FragmentDefinitionNode>()
            .ToDictionary(f => f.Name.Value, StringComparer.Ordinal);

        foreach (var operation in document.Definitions.OfType<OperationDefinitionNode>())
        {
            var count = Count(operation.SelectionSet, fragments, new HashSet<string>(StringComparer.Ordinal));
            if (count > max)
            {
                context.ReportError(ErrorBuilder.New()
                    .SetMessage($"The operation has {count} root fields; at most {max} are allowed.")
                    .SetCode(GraphQLSetup.MaxRootFieldsCode)
                    .AddLocation(operation)
                    .Build());
            }
        }
    }

    private static int Count(SelectionSetNode set, Dictionary<string, FragmentDefinitionNode> fragments, HashSet<string> visiting)
    {
        var count = 0;
        foreach (var selection in set.Selections)
        {
            switch (selection)
            {
                case FieldNode:
                    count++;
                    break;
                case InlineFragmentNode inline:
                    count += Count(inline.SelectionSet, fragments, visiting);
                    break;
                case FragmentSpreadNode spread when fragments.TryGetValue(spread.Name.Value, out var fragment) && visiting.Add(spread.Name.Value):
                    count += Count(fragment.SelectionSet, fragments, visiting);
                    visiting.Remove(spread.Name.Value);
                    break;
            }
        }

        return count;
    }
}
