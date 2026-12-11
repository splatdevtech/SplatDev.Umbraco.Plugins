using SplatDev.Umbraco.Headless.GraphQL.Reflection;

namespace SplatDev.Umbraco.Headless.GraphQL.Media;

public partial class MediaItemBase
{
    public static TMediaItem? CreateMediaItem<TMediaItem>(CreateCommand command, IDependencyReflectorFactory dependencyReflectorFactory)
        where TMediaItem : MediaItemBase
    {
        ArgumentNullException.ThrowIfNull(command);
        ArgumentNullException.ThrowIfNull(dependencyReflectorFactory);

        TMediaItem? createdMediaItem = dependencyReflectorFactory.GetReflectedType<TMediaItem>(typeof(TMediaItem), [command]);

        if (createdMediaItem == null)
        {
            return default;
        }
        else
        {
            return createdMediaItem;
        }
    }
}
