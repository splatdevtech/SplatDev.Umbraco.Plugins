using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using SplatDev.Umbraco.Plugins.MemberNotifications.Components;
using SplatDev.Umbraco.Plugins.MemberNotifications.Services;
#if NET10_0_OR_GREATER
using SplatDev.Umbraco.Plugins.MemberNotifications.Notifications;
using Umbraco.Cms.Core.Notifications;
#endif

namespace SplatDev.Umbraco.Plugins.MemberNotifications.Composers;

public class MemberNotificationsComponentComposer : ComponentComposer<MemberNotificationsComponent>
{
}

public class MemberNotificationsComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddScoped<INotificationService, NotificationService>();

        // The settings screen's controller and the security handlers both read this. It was
        // left unregistered when the screen was added, so every call to the settings API
        // failed to activate its controller and answered 500.
        builder.Services.AddSingleton<INotificationSettingsStore, NotificationSettingsStore>();

#if NET10_0_OR_GREATER
        // The fourteen security events the settings screen configures. Without these the
        // screen saved rules that nothing ever acted on.
        builder.Services.AddScoped<SecurityNotificationDispatcher>();

        builder
            .AddNotificationAsyncHandler<MemberLoginSuccessNotification, MemberSecurityHandlers>()
            .AddNotificationAsyncHandler<MemberLoginFailedNotification, MemberSecurityHandlers>()
            .AddNotificationAsyncHandler<MemberLogoutSuccessNotification, MemberSecurityHandlers>()
            .AddNotificationAsyncHandler<MemberTwoFactorRequestedNotification, MemberSecurityHandlers>()
            .AddNotificationAsyncHandler<AssignedMemberRolesNotification, MemberRoleHandlers>()
            .AddNotificationAsyncHandler<RemovedMemberRolesNotification, MemberRoleHandlers>()
            .AddNotificationAsyncHandler<UserLoginSuccessNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserLoginFailedNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserPasswordChangedNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserPasswordResetNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserForgotPasswordRequestedNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserTwoFactorRequestedNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserLockedNotification, UserSecurityHandlers>()
            .AddNotificationAsyncHandler<UserUnlockedNotification, UserSecurityHandlers>();
#endif
    }
}
