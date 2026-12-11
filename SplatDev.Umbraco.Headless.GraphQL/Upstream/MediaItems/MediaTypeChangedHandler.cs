using SplatDev.Umbraco.Headless.GraphQL.TypeModules;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;

namespace SplatDev.Umbraco.Headless.GraphQL.MediaItems;

/// <summary>
/// Triggers GraphQL schema rebuild when media types changes
/// </summary>
internal class MediaTypeChangedHandler : INotificationAsyncHandler<MediaTypeChangedNotification>
{
    private readonly UmbracoTypeModule _mediaTypeModule;

    public MediaTypeChangedHandler(UmbracoTypeModule mediaTypeModule)
    {
        _mediaTypeModule = mediaTypeModule;
    }

    public Task HandleAsync(MediaTypeChangedNotification notification, CancellationToken cancellationToken)
    {
        _mediaTypeModule.OnTypesChanged(EventArgs.Empty);

        return Task.CompletedTask;
    }
}
