# Mailer

Umbraco email integration plugin — send templated HTML emails from Umbraco using SMTP (MailKit) or Microsoft Graph API. Supports Umbraco 13 (net8.0) and Umbraco 17 (net10.0).


<!-- screenshot:start -->

![Mailer dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.Mailer/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.Mailer.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.Mailer)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 13.x    | 8.0  | 2.2.2           |
| 17.x    | 10.0 | 2.2.2           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.Mailer
```

## Quick Start

No registration call is needed. The package ships Umbraco composers, so the `AddComposers()` already in the default `Program.cs` picks the plugin up as soon as the package is referenced.

## Configuration

The plugin reads SMTP settings from Umbraco's standard `GlobalSettings:Smtp` block in `appsettings.json`:

```json
{
  "Umbraco": {
    "CMS": {
      "Global": {
        "Smtp": {
          "Host": "smtp.example.com",
          "Port": 587,
          "Username": "noreply@example.com",
          "Password": "<your-password>",
          "SecureSocketOptions": "StartTls"
        }
      }
    }
  }
}
```

## Usage

### Sending Template-Based Email

Inject `IEmailService<T>` and call `SendEmailAsync` with a view-model:

```csharp
using SplatDev.Umbraco.Plugins.Mailer.Models;
using SplatDev.Umbraco.Plugins.Mailer.Services;

public class OrderConfirmationHandler(IEmailService<OrderModel> emailService)
{
    public async Task SendAsync()
    {
        var model = new EmailModel<OrderModel>
        {
            Subject = "Your order has shipped",
            View = "~/Views/Mail/OrderConfirmation.cshtml",
            From = new MailboxAddress("Shop", "noreply@example.com"),
            To = new MailboxAddress("Customer", "customer@example.com"),
            Model = new OrderModel { OrderId = "12345" }
        };

        await emailService.SendEmailAsync(model);
    }
}
```

### Testing Email Configuration

The `MailerApiController` exposes a test endpoint at `/umbraco/backoffice/api/Mailer/SendTestAsync?email=test@example.com` — sends a confirmation HTML email to verify SMTP is wired correctly.

## Architecture

| Component | Role |
|-----------|------|
| `EmailService<T>` | Generates HTML from Razor views via `ViewRenderService` and delivers via MailKit SMTP |
| `MicrosoftGraphMailerService` | Sends email through Microsoft Graph API (Exchange Online) |
| `EmailModel<T>` | Generic container: subject, body, from/to addresses, Razor view path, domain URL |
| `MailerComposer` | Registers both services in DI |

## Dependencies

- MailKit (SMTP delivery)
- Microsoft Graph SDK (Exchange Online delivery)
- Umbraco `GlobalSettings:Smtp` configuration

## Changelog

### 2.2.2 — 2026-12-10

The dashboard's test send now says what went wrong. A missing setting, or the mail provider refusing the message, used to come back as an empty 500, so the dashboard could only show "Failed to send email: 500". It now names the settings still missing under `Umbraco:CMS:Global:Smtp` (`From`, and for Microsoft Graph `TenantId`, `Username` and `Password`), or passes on the provider's own reason. An empty address is refused before anything is sent.

### 2.2.1 — 2026-12-04

The dashboard's "send a test email" never reached the server. The action was mapped at the site root (`/send-test`) instead of under the controller, so the dashboard's request matched nothing. It is now `/umbraco/api/mailer/send-test` on Umbraco 17 and `/umbraco/backoffice/api/MailerApi/send-test` on Umbraco 13.

### 2.2.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. MailKit and MimeKit move from 4.15.1 to 4.18.1, the minimum the new Umbraco releases require. The backoffice client's build toolchain was also brought up to date (Vite 6.4.6, with patched transitive dependencies), closing published npm security advisories; the shipped JavaScript is unchanged. Microsoft.Kiota.Abstractions (1.22.0), Microsoft.Bcl.Memory (9.0.14) and System.Security.Cryptography.Pkcs (10.0.13) are now pinned. Microsoft.Graph and Umbraco brought in older versions of each with published high-severity advisories. No functional changes.

### 2.1.13 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 2.1.12 — 2026-08-26

The NuGet listing now shows the dashboard. It had no screenshot before, so the listing gave no picture of what the plugin looks like in the backoffice.

### 2.1.11 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 2.1.10 — 2026-08-25

Documentation only, no code change. The README's Quick Start told you to call a registration method that does not exist in this package — following it produced a compile error on the first build. There is nothing to register: the package ships Umbraco composers and the `AddComposers()` already in the default `Program.cs` finds it. The Compatibility table also now shows the version actually being shipped instead of the one it was written at.

### 2.1.9 — 2026-08-24

Removes a dashboard screenshot that showed an error toast. It was captured against a site where this plugin's API was unreachable, so it advertised a broken dashboard. No screenshot is better than a misleading one; a replacement will be taken against a working install.

### 2.1.8 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.1.7 — 2026-08-21
- A failed request now says so in the dashboard. Previously the dashboard kept its previous (usually empty) state, so a refused or failed call looked identical to having no data.

### 2.1.6 — 2026-08-21
- Dashboard now sends the backoffice token with its API calls. On Umbraco 17 those calls were arriving unauthenticated and coming back 401, which the dashboard rendered as an empty state rather than an error.
- A failed request now raises a notification instead of leaving the dashboard looking like there is simply no data.

## License

MIT © [SplatDev](https://github.com/splatdevtech)

---

[Feedback](mailto:feedback@splatdev.com)

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
