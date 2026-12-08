using SplatDev.Umbraco.Plugins.Payments.PagSeguro.Models;

namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Services;

public interface IPagSeguroService
{
    PagSeguroConfig GetConfig();

    /// <summary>
    /// Creates a PagBank hosted checkout (<c>POST /checkouts</c>) and returns its id and the
    /// payment page the customer should be sent to.
    /// </summary>
    /// <exception cref="PagSeguroApiException">PagBank refused the request.</exception>
    Task<PagSeguroCheckoutResult> CreateTransaction(string orderRef, decimal amount, string description, CancellationToken ct = default);

    /// <summary>
    /// Looks up a checkout by the id <see cref="CreateTransaction"/> returned (<c>CHEC_…</c>).
    /// Returns the payment status of its charge once the customer has paid
    /// (<c>PAID</c>, <c>WAITING</c>, <c>DECLINED</c>, …), otherwise the checkout's own status
    /// (<c>ACTIVE</c>, <c>INACTIVE</c>, <c>EXPIRED</c>).
    /// </summary>
    /// <exception cref="PagSeguroApiException">PagBank refused the request.</exception>
    Task<string> GetTransactionStatus(string checkoutId, CancellationToken ct = default);
}

public record PagSeguroCheckoutResult(string CheckoutId, string PaymentUrl, string Status);

public class PagSeguroApiException(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}
