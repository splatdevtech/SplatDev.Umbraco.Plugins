using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using SplatDev.Umbraco.Plugins.Payments.PagSeguro.Models;

namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Services;

/// <summary>
/// PagBank (PagSeguro) hosted checkout through the current REST API,
/// https://developer.pagbank.com.br/reference/criar-checkout.
/// </summary>
/// <remarks>
/// Up to 2.3.0 this called the legacy v2 XML API (<c>ws.pagseguro.uol.com.br/v2/checkout</c>
/// with email + token in the query string), which refuses the tokens PagBank issues today.
/// </remarks>
public class PagSeguroService(IHttpClientFactory httpClientFactory, IConfiguration configuration) : IPagSeguroService
{
    public const string HttpClientName = "PagSeguro";
    public const string SandboxBaseUrl = "https://sandbox.api.pagseguro.com";
    public const string ProductionBaseUrl = "https://api.pagseguro.com";

    // PagBank's limits on checkout fields.
    private const int MaxItemName = 100;
    private const int MaxReferenceId = 64;

    public PagSeguroConfig GetConfig() => new()
    {
        Token = configuration["PagSeguro:Token"] ?? string.Empty,
        Sandbox = bool.TryParse(configuration["PagSeguro:Sandbox"], out var sb) && sb,
    };

    public async Task<PagSeguroCheckoutResult> CreateTransaction(
        string orderRef, decimal amount, string description, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(orderRef);
        if (amount <= 0) throw new ArgumentOutOfRangeException(nameof(amount), "Amount must be greater than zero.");

        var body = new
        {
            reference_id = Truncate(orderRef, MaxReferenceId),
            items = new[]
            {
                new
                {
                    reference_id = "1",
                    name = Truncate(string.IsNullOrWhiteSpace(description) ? orderRef : description, MaxItemName),
                    quantity = 1,
                    // PagBank takes centavos. Round, never truncate: 0.29 * 100 must stay 29.
                    unit_amount = (long)Math.Round(amount * 100, 0, MidpointRounding.AwayFromZero),
                },
            },
        };

        using var response = await CreateClient().PostAsJsonAsync("checkouts", body, ct);
        using var doc = await ReadAsync(response, ct);
        var root = doc.RootElement;

        var id = GetString(root, "id");
        var payUrl = FindLink(root, "PAY");
        if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(payUrl))
            throw new PagSeguroApiException((int)response.StatusCode,
                "PagBank created the checkout but returned no id or payment link.");

        return new PagSeguroCheckoutResult(id, payUrl, GetString(root, "status") ?? string.Empty);
    }

    public async Task<string> GetTransactionStatus(string checkoutId, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(checkoutId);

        var client = CreateClient();
        using var response = await client.GetAsync($"checkouts/{Uri.EscapeDataString(checkoutId)}", ct);
        using var doc = await ReadAsync(response, ct);
        var root = doc.RootElement;

        // Once a buyer pays, the checkout lists the order(s) it produced, and their charge
        // status is what the caller wants to know. The checkout itself stays ACTIVE. PagBank
        // lists those orders with an empty "charges" array, though, so the charge has to be
        // read from the order. Before any payment only the checkout's own status exists.
        var status = FindChargeStatus(root);
        if (status is null)
        {
            foreach (var orderId in Enumerable.Reverse(OrderIds(root)))
            {
                using var orderResponse = await client.GetAsync($"orders/{Uri.EscapeDataString(orderId)}", ct);
                using var order = await ReadAsync(orderResponse, ct);
                status = LastChargeStatus(order.RootElement);
                if (status is not null)
                    break;
            }
        }

        return status ?? GetString(root, "status") ?? string.Empty;
    }

    private HttpClient CreateClient()
    {
        var config = GetConfig();
        if (string.IsNullOrWhiteSpace(config.Token))
            throw new PagSeguroApiException(0, "PagSeguro:Token is not configured.");

        var client = httpClientFactory.CreateClient(HttpClientName);
        client.BaseAddress = new Uri((config.Sandbox ? SandboxBaseUrl : ProductionBaseUrl) + "/");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", config.Token);
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        return client;
    }

    private static async Task<JsonDocument> ReadAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var text = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
            throw new PagSeguroApiException((int)response.StatusCode, DescribeError((int)response.StatusCode, text));

        try
        {
            return JsonDocument.Parse(text);
        }
        catch (JsonException)
        {
            throw new PagSeguroApiException((int)response.StatusCode, "PagBank returned a response that is not JSON.");
        }
    }

    // PagBank reports refusals as {"error_messages":[{"code","error","description","parameter_name"}]}.
    internal static string DescribeError(int statusCode, string body)
    {
        var prefix = $"PagBank returned HTTP {statusCode}";
        if (string.IsNullOrWhiteSpace(body))
            return prefix + " with an empty body.";

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("error_messages", out var errors)
                && errors.ValueKind == JsonValueKind.Array)
            {
                var parts = errors.EnumerateArray().Select(e =>
                {
                    var text = GetString(e, "description") ?? GetString(e, "error") ?? GetString(e, "code") ?? "error";
                    var param = GetString(e, "parameter_name");
                    return string.IsNullOrEmpty(param) ? text : $"{param}: {text}";
                }).ToList();
                if (parts.Count > 0)
                    return $"{prefix}: {string.Join("; ", parts)}";
            }
        }
        catch (JsonException)
        {
            // fall through to the generic message
        }

        return $"{prefix}: {Truncate(body, 300)}";
    }

    private static string? FindLink(JsonElement root, string rel)
    {
        if (!root.TryGetProperty("links", out var links) || links.ValueKind != JsonValueKind.Array)
            return null;

        return links.EnumerateArray()
            .Where(l => string.Equals(GetString(l, "rel"), rel, StringComparison.OrdinalIgnoreCase))
            .Select(l => GetString(l, "href"))
            .FirstOrDefault(h => !string.IsNullOrEmpty(h));
    }

    private static IEnumerable<JsonElement> Orders(JsonElement root) =>
        root.TryGetProperty("orders", out var orders) && orders.ValueKind == JsonValueKind.Array
            ? orders.EnumerateArray()
            : [];

    private static string? FindChargeStatus(JsonElement root) =>
        Orders(root).Select(LastChargeStatus).LastOrDefault(s => s is not null);

    private static List<string> OrderIds(JsonElement root) =>
        Orders(root).Select(o => GetString(o, "id")).Where(id => !string.IsNullOrEmpty(id)).Select(id => id!).ToList();

    private static string? LastChargeStatus(JsonElement order) =>
        order.ValueKind == JsonValueKind.Object
        && order.TryGetProperty("charges", out var charges)
        && charges.ValueKind == JsonValueKind.Array
            ? charges.EnumerateArray().Select(c => GetString(c, "status")).LastOrDefault(s => !string.IsNullOrEmpty(s))
            : null;

    private static string? GetString(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static string Truncate(string value, int max) => value.Length <= max ? value : value[..max];
}
