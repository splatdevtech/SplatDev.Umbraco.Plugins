using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Umbraco.Cms.Web.Common.Authorization;
using Umbraco.Cms.Web.Common.Controllers;
using SplatDev.Umbraco.Plugins.Payments.PagSeguro.Services;

namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Controllers;

/// <remarks>
/// Backoffice users only. CreateTransaction used to accept anonymous requests with the
/// amount taken from the request body, so anyone who found the URL could open a PagBank
/// checkout for any sum against the site's account. A storefront should call
/// <see cref="IPagSeguroService.CreateTransaction"/> from its own server code, with the
/// price looked up from its catalogue rather than taken from the browser.
/// GetTransactionStatus stays anonymous: it only reports the status of a checkout whose
/// id the caller already holds, which is what a public return page needs.
/// </remarks>
[Authorize(Policy = AuthorizationPolicies.BackOfficeAccess)]
[Route("umbraco/api/pagseguro/[action]")]
public class PagSeguroApiController : ControllerBase
{
    private readonly IPagSeguroService _service;

    public PagSeguroApiController(IPagSeguroService service)
    {
        _service = service;
    }

    [HttpGet]
    public IActionResult GetConfig()
    {
        var config = _service.GetConfig();
        // Report whether credentials are present, never the token itself. The dashboard
        // used to treat a 200 from this endpoint as "connected to PagSeguro", which it
        // answers just as happily with nothing configured at all — so an untouched
        // install claimed a live production connection.
        // PagBank's current API authenticates with the token alone; the e-mail the legacy
        // API also needed is no longer read.
        return Ok(new
        {
            config.Sandbox,
            Configured = !string.IsNullOrWhiteSpace(config.Token),
        });
    }

    [HttpPost]
    public async Task<IActionResult> CreateTransaction([FromBody] CreateTransactionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.OrderRef))
            return BadRequest("OrderRef is required.");

        if (request.Amount <= 0)
            return BadRequest("Amount must be greater than zero.");

        try
        {
            var checkout = await _service.CreateTransaction(
                request.OrderRef, request.Amount, request.Description ?? request.OrderRef, HttpContext.RequestAborted);

            return Ok(new { checkoutId = checkout.CheckoutId, checkoutUrl = checkout.PaymentUrl, status = checkout.Status });
        }
        catch (PagSeguroApiException ex)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { error = ex.Message });
        }
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetTransactionStatus(string code)
    {
        // "code" is kept as the parameter name so existing callers still bind; it now
        // carries the checkout id (CHEC_…) that CreateTransaction returns.
        if (string.IsNullOrWhiteSpace(code))
            return BadRequest("code is required.");

        try
        {
            var status = await _service.GetTransactionStatus(code, HttpContext.RequestAborted);
            return Ok(new { code, status });
        }
        catch (PagSeguroApiException ex)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { error = ex.Message });
        }
    }
}

public record CreateTransactionRequest(string OrderRef, decimal Amount, string? Description);
