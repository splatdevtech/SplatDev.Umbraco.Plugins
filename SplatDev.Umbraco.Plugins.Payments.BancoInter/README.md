# Payments.BancoInter

Banco Inter payment integration for Umbraco — supports Pix (immediate and due charges), Boleto com Pix, Banking (outbound Pix, boleto payments, balance/statement), and webhook handling.


<!-- screenshot:start -->

![Payments.BancoInter dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.Payments.BancoInter/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.Payments.BancoInter.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.Payments.BancoInter)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 17.x    | 10.0 | 1.4.2           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.Payments.BancoInter
```

## Quick Start

The plugin auto-registers via `BancoInterComposer`, which sets up the EF Core DbContext, `HttpClient`, memory cache, and four scoped services: Auth, Pix, Boleto, and Banking.

## Configuration

Add to `appsettings.json`:

```json
{
  "BancoInter": {
    "ClientId": "your-client-id",
    "ClientSecret": "your-client-secret",
    "CertificatePath": "/path/to/Inter_API_Certificado.crt",
    "CertificateKeyPath": "/path/to/Inter_API_Chave.key",
    "Sandbox": true
  },
  "ConnectionStrings": {
    "umbracoDbDSN": "Server=localhost;Database=umbraco;Trusted_Connection=True;"
  }
}
```

Inter requires mutual TLS on every call, so the certificate is not optional. Use the `.crt`/`.key` pair downloaded with the application from Inter's developer portal, as above, or a PKCS#12 bundle: `CertificatePath` pointing at the `.pfx`/`.p12` plus `CertificatePassword`, with no `CertificateKeyPath`. A path that does not exist fails on the first call rather than sending the request without a certificate.

`"Sandbox": true` calls `cdpj-sandbox.partners.uatinter.co`; `false` calls production. `"Environment": "sandbox"` or `"production"` is accepted too. With neither set the plugin uses the sandbox, so production is only ever reached when asked for.

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/umbraco/api/bancointersandbox/CreatePixCharge` | Create a Pix charge |
| GET | `/umbraco/api/bancointersandbox/GetPixCharge?txid=` | Query a Pix charge |
| POST | `/umbraco/api/bancointersandbox/IssueBoleto` | Issue a Boleto |
| GET | `/umbraco/api/bancointersandbox/GetBoletoPdf?nossoNumero=` | Download Boleto PDF |
| GET | `/umbraco/api/bancointersandbox/GetBalance` | Check account balance |
| GET | `/umbraco/api/bancointersandbox/GetStatement?startDate=&endDate=` | Get account statement |
| POST | `/umbraco/api/bancointersandbox/WebhookPix` | Receive Pix webhook notifications |
| POST | `/umbraco/api/bancointersandbox/RegisterPixWebhook` | Register a Pix webhook |

## Payment Methods

| Method | Description |
|--------|-------------|
| Pix Imediato | Instant Pix transfer |
| Pix Vencimento | Pix with due date |
| Boleto com Pix | Boleto that can be paid via Pix |
| Banking Outbound Pix | Send Pix transfers from your account |
| Banking Boleto | Pay boletos from your account |
| Banking Statement | View account statement |

## Known Limitations

- API route prefix is `bancointersandbox` — production routing may use a different prefix
- Banking endpoints expose balance and statement data without granular access control
- Certificate-based (mTLS) authentication is required; the certificate is attached by this plugin from `BancoInter:CertificatePath`
- Direct project reference to `SplatDev.Payments.BancoInter` (not a NuGet package dependency)
- Webhook payload signature verification is handled at the library level

## Changelog

### 1.4.2 — 2026-12-07

Banco Inter calls can now succeed. Inter requires a client certificate on every request, the token included. The plugin read `CertificatePath` from configuration and then never attached it, so every Pix, Boleto and Banking call was refused, in the sandbox and in production alike. The certificate is now attached to all of them: either the `.crt`/`.key` pair Inter issues (`CertificatePath` + `CertificateKeyPath`), or a `.pfx` with `CertificatePassword`.

The environment setting now works as documented. This README said `"Environment": "sandbox"`, but the plugin only read `"Sandbox": true`, so a site configured from the README called Inter's production API, while the dashboard status reported "sandbox". Both keys are read now. With neither set, the plugin uses the sandbox everywhere; before, the API calls went to production and the dashboard said sandbox.

### 1.4.1 — 2026-12-04

The README no longer lists Umbraco 13. This package is for Umbraco 17 only: it has no Umbraco 13 backoffice UI and is not supported on Umbraco 13. Nothing in the package itself changed.

### 1.4.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. Microsoft.Extensions.Caching.Memory on the Umbraco 13 target also moves from 8.0.0 to 8.0.1, closing a published high-severity advisory. No functional changes.

### 1.3.3 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 1.3.2 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 1.3.1 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 1.3.0 — 2026-08-23

The Umbraco Marketplace listing now carries this plugin's screenshots. The listing keeps its own screenshot list rather than reading the README, and this one was empty — so the entry showed no images at all.

### 1.2.2 — 2026-08-21
- Pix settlement callbacks work again. The webhook sat behind the backoffice authorization added in 1.2.0, so Banco Inter's server — which has no backoffice session — was answered with 401 and a charge stayed pending even after the payer had paid.
- The webhook is now gated on a shared secret (`BancoInter:WebhookSecret`) supplied on the callback URL, and refuses everything while that secret is unset rather than defaulting to open. It marks transactions as settled, so an anonymous caller must not be able to reach it.
- Registering the webhook builds the callback URL server-side and appends the secret, so the secret never passes through the browser.
- The dashboard reaches the plugin's operations for the first time — it previously made no requests at all. It reads the balance on demand, creates Pix charges, registers callbacks, and lists the charges and boletos this site has created.
- Sandbox and production are stated at the top of the dashboard, and the create button says "Create a real charge" outside sandbox. The same button either issues a test instrument or moves money.
- Added GetTransactions and GetStatus. Every charge and boleto was already recorded in the plugin's own table with no way to read it back.

### 1.2.1 — 2026-08-21
- The plugin's tables are created on startup. They were never created before, so anything touching them failed on a fresh install.
- Runs on SQLite as well as SQL Server. It previously assumed SQL Server and failed with "Keyword not supported: 'cache'" on the database Umbraco's installer offers by default.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
