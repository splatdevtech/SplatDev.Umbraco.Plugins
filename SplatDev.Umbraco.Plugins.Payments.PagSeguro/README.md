# Payments.PagSeguro

<!-- screenshot:start -->

![Payments.PagSeguro dashboard](https://raw.githubusercontent.com/splatdevtech/SplatDev.Umbraco.Plugins/master/SplatDev.Umbraco.Plugins.Payments.PagSeguro/docs/screenshots/01-dashboard.png)

<!-- screenshot:end -->

PagBank (PagSeguro) payment integration for Umbraco — create hosted checkouts through PagBank's current API, look up their payment status, and test both from a backoffice dashboard.

[![NuGet](https://img.shields.io/nuget/v/SplatDev.Umbraco.Plugins.Payments.PagSeguro.svg)](https://www.nuget.org/packages/SplatDev.Umbraco.Plugins.Payments.PagSeguro)

## Compatibility

| Umbraco | .NET | Package Version |
|---------|------|-----------------|
| 13.x    | 8.0  | 4.0.0           |
| 17.x    | 10.0 | 4.0.0           |

## Installation

```sh
dotnet add package SplatDev.Umbraco.Plugins.Payments.PagSeguro
```

## Quick Start

The plugin auto-registers via `PagSeguroComposer`, which sets up the EF Core DbContext, `HttpClient`, and `IPagSeguroService`.

## Configuration

Add to `appsettings.json`:

```json
{
  "PagSeguro": {
    "Token": "your-pagbank-api-token",
    "Sandbox": true
  },
  "ConnectionStrings": {
    "umbracoDbDSN": "Server=localhost;Database=umbraco;Trusted_Connection=True;"
  }
}
```

The plugin uses PagBank's current REST API (`https://api.pagseguro.com`, or `https://sandbox.api.pagseguro.com` when `Sandbox` is `true`). `Sandbox` defaults to `false`, which means production. `Token` is a PagBank API token, sent as a Bearer header. Generate it in PagBank under **Perfis de Integração › Vendedor › Credenciais**; the sandbox and production accounts each have their own.

### Upgrading from 2.x

2.x used the legacy v2 XML API, which refuses the tokens PagBank issues today. In 3.0:

- `PagSeguro:Email` is no longer read; remove it. Replace `PagSeguro:Token` with a token from the current API if yours is a legacy one.
- `CreateTransaction` returns `checkoutId` along with `checkoutUrl`. The payment page is now `pagamento.pagseguro.uol.com.br`.
- `GetTransactionStatus?code=` takes that `checkoutId` (`CHEC_…`), not a legacy transaction code. It returns PagBank's status names: the charge status once paid (`PAID`, `WAITING`, `IN_ANALYSIS`, `DECLINED`, `CANCELED`), otherwise the checkout's (`ACTIVE`, `INACTIVE`, `EXPIRED`). The old numeric codes (`1`–`7`) are gone.
- `IPagSeguroService.CreateTransaction` returns a `PagSeguroCheckoutResult` instead of a URL string. When PagBank refuses a request, it throws `PagSeguroApiException` with PagBank's own error message, and the API endpoints answer 502 with `{ "error": "…" }`.

## API Endpoints

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/umbraco/api/pagseguro/GetConfig` | Backoffice | Whether a token is configured, and the sandbox flag. The token itself is never returned. |
| POST | `/umbraco/api/pagseguro/CreateTransaction` | Backoffice | Creates a PagBank hosted checkout and returns its id and payment URL. Used by the dashboard's test checkout. |
| GET | `/umbraco/api/pagseguro/GetTransactionStatus?code=` | Anonymous | Status of a checkout, by the `checkoutId` above |

`CreateTransaction` is not a storefront endpoint: the amount comes from the request, so an open endpoint lets anyone open a checkout for any sum against your account. Create checkouts from your own server code instead, with the price taken from your catalogue.

## Usage

```csharp
// In your own controller: the price comes from your catalogue, never from the browser.
public class CheckoutController(IPagSeguroService pagSeguro, IOrderRepository orders) : Controller
{
    [HttpPost]
    public async Task<IActionResult> Pay(int orderId, CancellationToken ct)
    {
        var order = await orders.Get(orderId, ct);
        var checkout = await pagSeguro.CreateTransaction(order.Reference, order.Total, order.Description, ct);
        order.PagBankCheckoutId = checkout.CheckoutId;   // look its status up later
        await orders.Save(order, ct);
        return Redirect(checkout.PaymentUrl);
    }
}
```

```javascript
// A public return page can read the status without signing in
const { status } = await (await fetch(`/umbraco/api/pagseguro/GetTransactionStatus?code=${checkoutId}`)).json();
```

## Known Limitations

- One line item per checkout: the order reference, amount and description become a single item. The customer chooses card, Pix or boleto on PagBank's page.
- No webhook endpoint. Poll `GetTransactionStatus`, or receive PagBank's notifications in your own controller.
- The plugin calls PagBank directly; it does not use the `SplatDev.Payments.PagSeguro` library.

## Changelog

### 4.0.0 — 2026-12-09

`CreateTransaction` and `GetConfig` now require a signed-in backoffice user. `CreateTransaction` used to accept anonymous requests and took the amount from the request body, so anyone who found the URL could open a PagBank checkout for any sum against the site's account. The dashboard is unaffected. Breaking for a storefront that posted to `CreateTransaction` from the browser: call `IPagSeguroService.CreateTransaction` from your own server code instead, with the price looked up on the server (see Usage). `GetTransactionStatus` stays anonymous, so public return pages keep working.

### 3.0.1 — 2026-12-08

`GetTransactionStatus` now reports a paid checkout as paid. Once a buyer pays, PagBank lists the resulting order on the checkout but leaves out its charges, and the checkout itself stays `ACTIVE`, so 3.0.0 kept answering `ACTIVE` after the money had arrived. The status is now read from the order (`PAID`, `WAITING`, `DECLINED` and so on), using the most recent order that has a charge, and the checkout's own status is returned only while nothing has been paid. Found by paying a boleto in PagBank's sandbox.

### 3.0.0 — 2026-12-08

Moves to PagBank's current API. 2.x called the legacy v2 XML checkout (`ws.pagseguro.uol.com.br`, with the e-mail and token in the query string), which refuses the tokens PagBank issues today, so creating a transaction failed for any new account. Checkouts are now created through `POST /checkouts` with a Bearer token, and the customer is sent to PagBank's hosted payment page, where card, Pix and boleto are offered.

Breaking: `PagSeguro:Email` is no longer used, `GetTransactionStatus` takes the new `checkoutId` and returns PagBank's status names, and `IPagSeguroService.CreateTransaction` returns a `PagSeguroCheckoutResult`. See "Upgrading from 2.x" above. PagBank's refusals are now reported with their own message instead of an unhandled 500, the dashboard's "configured" check needs only the token, and amounts are rounded to centavos instead of truncated.

The current API was checked against a PagBank sandbox account: it authenticates (a wrong token gets 401), but this account's sandbox answers every `/checkouts` call with an empty 500, even a malformed one, so the full flow was tested against PagBank's documented responses rather than a live checkout.

### 2.3.0 — 2026-12-03

Built against the latest minor releases of Umbraco: Umbraco 13.16.5 (up from 13.12.0) and Umbraco 17.8.2 (up from 17.3.4). These are now the minimum supported versions, so a site on an earlier 13.x or 17.x release must upgrade Umbraco before installing this version. The backoffice client's build toolchain was also brought up to date (Vite 6.4.6, with patched transitive dependencies), closing published npm security advisories; the shipped JavaScript is unchanged. No functional changes.

### 2.2.3 — 2026-10-28

Maintenance release. The backoffice client is now built with Vite 6.4.5 and freshly resolved dependencies, closing published npm security advisories against the previous build chain. The README also gained a bug-report link. No functional changes.

### 2.2.2 — 2026-08-26

Fixes a duplicate registration on sites that still have a physical App_Plugins folder for this plugin, left behind by an older release that copied content into the site. Umbraco registered those extensions twice - once from its own scan of the folder, once from this package's embedded manifest - and logged "Extension with alias ... is already registered". The embedded manifest now yields to the physical copy.

### 2.2.1 — 2026-08-24

Package metadata only: the listing now carries an icon and search tags, and the project and repository links point at the organisation that actually hosts this code. No code changes.

### 2.2.0 — 2026-08-23

The Umbraco Marketplace listing now carries this plugin's screenshots. The listing keeps its own screenshot list rather than reading the README, and this one was empty — so the entry showed no images at all.

### 2.1.7 — 2026-08-22
- The dashboard renders. It threw while loading — Lit's `css` tag rejects an interpolated plain string, and the brand colours were interpolated as strings — so the custom element was never defined and the panel came up empty on every install.
- The status no longer claims a connection it has not made. It read "Conectado" whenever the plugin's own config endpoint answered, which it does with nothing configured at all, so an untouched install reported a live production connection. It now reports whether credentials are present: "Configurado" or "Não configurado".
- An install with no credentials says so up front, instead of letting the first transaction fail at PagSeguro.

### 2.1.6 — 2026-08-21
- A failed request now says so in the dashboard. Previously the dashboard kept its previous (usually empty) state, so a refused or failed call looked identical to having no data.

### 2.1.5 — 2026-08-21
- Dashboard now sends the backoffice token with its API calls. On Umbraco 17 those calls were arriving unauthenticated and coming back 401, which the dashboard rendered as an empty state rather than an error.
- A failed request now raises a notification instead of leaving the dashboard looking like there is simply no data.
- The plugin's tables are created on startup. They were never created before, so anything touching them failed on a fresh install.
- Runs on SQLite as well as SQL Server. It previously assumed SQL Server and failed with "Keyword not supported: 'cache'" on the database Umbraco's installer offers by default.

## License

MIT © [SplatDev](https://github.com/SplatDev-Ltda)

---

📎 Found a bug? [Report it](https://mybusiness.splatdev.tech/report?project=umbraco)
