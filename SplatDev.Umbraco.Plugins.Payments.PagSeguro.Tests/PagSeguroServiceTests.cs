using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Moq;
using SplatDev.Umbraco.Plugins.Payments.PagSeguro.Services;
using Xunit;

namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Tests;

public class PagSeguroServiceTests
{
    // Shape of the 200 response in https://developer.pagbank.com.br/reference/criar-checkout.
    private const string CheckoutCreated = """
        {
          "id": "CHEC_1A2B3C4D-0000-0000-0000-000000000000",
          "reference_id": "order-42",
          "status": "ACTIVE",
          "links": [
            { "rel": "SELF", "href": "https://api.pagseguro.com/checkouts/CHEC_1A2B3C4D", "method": "GET" },
            { "rel": "INACTIVATE", "href": "https://api.pagseguro.com/checkouts/CHEC_1A2B3C4D/inactivate", "method": "POST" },
            { "rel": "PAY", "href": "https://pagamento.pagseguro.uol.com.br/pagamento?code=abc123", "method": "GET" }
          ]
        }
        """;

    private sealed class Recorder : HttpMessageHandler
    {
        public HttpRequestMessage? Request;
        public string? Body;
        public HttpStatusCode Status = HttpStatusCode.OK;
        public string Response = "{}";
        public Dictionary<string, string> ByPath = new();
        public List<string> Paths = new();

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            Paths.Add(request.RequestUri!.AbsolutePath);
            Body = request.Content is null ? null : await request.Content.ReadAsStringAsync(ct);
            var body = ByPath.TryGetValue(request.RequestUri!.AbsolutePath, out var routed) ? routed : Response;
            return new HttpResponseMessage(Status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private static PagSeguroService Create(Recorder handler, string? token = "tok-123", bool? sandbox = true)
    {
        var settings = new Dictionary<string, string?> { ["PagSeguro:Token"] = token };
        if (sandbox.HasValue) settings["PagSeguro:Sandbox"] = sandbox.Value.ToString();
        var config = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();

        var factory = new Mock<IHttpClientFactory>();
        factory.Setup(f => f.CreateClient(PagSeguroService.HttpClientName)).Returns(() => new HttpClient(handler, disposeHandler: false));
        return new PagSeguroService(factory.Object, config);
    }

    [Fact]
    public async Task CreateTransaction_posts_a_checkout_to_the_sandbox_with_a_bearer_token()
    {
        var handler = new Recorder { Response = CheckoutCreated };

        await Create(handler).CreateTransaction("order-42", 49.99m, "Plano mensal");

        Assert.Equal(HttpMethod.Post, handler.Request!.Method);
        Assert.Equal("https://sandbox.api.pagseguro.com/checkouts", handler.Request.RequestUri!.ToString());
        Assert.Equal("Bearer", handler.Request.Headers.Authorization!.Scheme);
        Assert.Equal("tok-123", handler.Request.Headers.Authorization.Parameter);
        Assert.DoesNotContain("token=", handler.Request.RequestUri.Query);
    }

    [Theory]
    [InlineData(false, "https://api.pagseguro.com/checkouts")]
    [InlineData(null, "https://api.pagseguro.com/checkouts")]
    public async Task CreateTransaction_uses_production_unless_sandbox_is_true(bool? sandbox, string expected)
    {
        var handler = new Recorder { Response = CheckoutCreated };

        await Create(handler, sandbox: sandbox).CreateTransaction("order-42", 10m, "x");

        Assert.Equal(expected, handler.Request!.RequestUri!.ToString());
    }

    [Theory]
    [InlineData("49.99", 4999)]
    [InlineData("0.29", 29)]
    [InlineData("10.005", 1001)]
    [InlineData("1500", 150000)]
    public async Task CreateTransaction_sends_the_amount_in_centavos(string amount, long expected)
    {
        var handler = new Recorder { Response = CheckoutCreated };

        await Create(handler).CreateTransaction("order-42", decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), "Item");

        using var body = JsonDocument.Parse(handler.Body!);
        var item = body.RootElement.GetProperty("items")[0];
        Assert.Equal(expected, item.GetProperty("unit_amount").GetInt64());
        Assert.Equal(1, item.GetProperty("quantity").GetInt32());
        Assert.Equal("Item", item.GetProperty("name").GetString());
        Assert.Equal("order-42", body.RootElement.GetProperty("reference_id").GetString());
    }

    [Fact]
    public async Task CreateTransaction_keeps_fields_within_PagBank_limits()
    {
        var handler = new Recorder { Response = CheckoutCreated };

        await Create(handler).CreateTransaction(new string('r', 80), 10m, new string('d', 150));

        using var body = JsonDocument.Parse(handler.Body!);
        Assert.Equal(64, body.RootElement.GetProperty("reference_id").GetString()!.Length);
        Assert.Equal(100, body.RootElement.GetProperty("items")[0].GetProperty("name").GetString()!.Length);
    }

    [Fact]
    public async Task CreateTransaction_returns_the_checkout_id_and_the_PAY_link()
    {
        var result = await Create(new Recorder { Response = CheckoutCreated }).CreateTransaction("order-42", 10m, "x");

        Assert.Equal("CHEC_1A2B3C4D-0000-0000-0000-000000000000", result.CheckoutId);
        Assert.Equal("https://pagamento.pagseguro.uol.com.br/pagamento?code=abc123", result.PaymentUrl);
        Assert.Equal("ACTIVE", result.Status);
    }

    [Fact]
    public async Task CreateTransaction_reports_PagBank_validation_errors()
    {
        var handler = new Recorder
        {
            Status = HttpStatusCode.BadRequest,
            Response = """{"error_messages":[{"code":"40002","error":"invalid_parameter","description":"must be greater than 0","parameter_name":"items[0].unit_amount"}]}""",
        };

        var ex = await Assert.ThrowsAsync<PagSeguroApiException>(() => Create(handler).CreateTransaction("o", 10m, "x"));

        Assert.Equal(400, ex.StatusCode);
        Assert.Contains("items[0].unit_amount: must be greater than 0", ex.Message);
    }

    [Fact]
    public async Task CreateTransaction_reports_an_empty_error_response()
    {
        var handler = new Recorder { Status = HttpStatusCode.InternalServerError, Response = "" };

        var ex = await Assert.ThrowsAsync<PagSeguroApiException>(() => Create(handler).CreateTransaction("o", 10m, "x"));

        Assert.Equal(500, ex.StatusCode);
        Assert.Contains("HTTP 500 with an empty body", ex.Message);
    }

    [Fact]
    public async Task CreateTransaction_refuses_to_call_PagBank_without_a_token()
    {
        var handler = new Recorder();

        await Assert.ThrowsAsync<PagSeguroApiException>(() => Create(handler, token: "").CreateTransaction("o", 10m, "x"));

        Assert.Null(handler.Request);
    }

    [Fact]
    public async Task CreateTransaction_fails_when_PagBank_returns_no_payment_link()
    {
        var handler = new Recorder { Response = """{"id":"CHEC_1","status":"ACTIVE","links":[]}""" };

        await Assert.ThrowsAsync<PagSeguroApiException>(() => Create(handler).CreateTransaction("o", 10m, "x"));
    }

    [Fact]
    public async Task GetTransactionStatus_returns_the_checkout_status_before_payment()
    {
        var handler = new Recorder { Response = CheckoutCreated };

        var status = await Create(handler).GetTransactionStatus("CHEC_1A2B3C4D");

        Assert.Equal(HttpMethod.Get, handler.Request!.Method);
        Assert.Equal("https://sandbox.api.pagseguro.com/checkouts/CHEC_1A2B3C4D", handler.Request.RequestUri!.ToString());
        Assert.Equal("ACTIVE", status);
    }

    [Fact]
    public async Task GetTransactionStatus_prefers_the_charge_status_once_paid()
    {
        var handler = new Recorder
        {
            Response = """{"id":"CHEC_1","status":"INACTIVE","orders":[{"id":"ORDE_1","charges":[{"id":"CHAR_1","status":"PAID"}]}]}""",
        };

        Assert.Equal("PAID", await Create(handler).GetTransactionStatus("CHEC_1"));
    }

    // What the sandbox actually returned after a boleto was paid: the checkout lists the order
    // but not its charges, and stays ACTIVE. The charge status lives only on the order.
    [Fact]
    public async Task GetTransactionStatus_reads_the_order_when_the_checkout_omits_its_charges()
    {
        var handler = new Recorder
        {
            ByPath =
            {
                ["/checkouts/CHEC_1"] = """{"id":"CHEC_1","status":"ACTIVE","orders":[{"id":"ORDE_1","charges":[]}]}""",
                ["/orders/ORDE_1"] = """{"id":"ORDE_1","charges":[{"id":"CHAR_1","status":"PAID","payment_method":{"type":"BOLETO"}}]}""",
            },
        };

        Assert.Equal("PAID", await Create(handler).GetTransactionStatus("CHEC_1"));
        Assert.Equal(new[] { "/checkouts/CHEC_1", "/orders/ORDE_1" }, handler.Paths);
    }

    [Fact]
    public async Task GetTransactionStatus_uses_the_latest_order_with_a_charge()
    {
        var handler = new Recorder
        {
            ByPath =
            {
                ["/checkouts/CHEC_1"] = """{"id":"CHEC_1","status":"ACTIVE","orders":[{"id":"ORDE_1"},{"id":"ORDE_2"}]}""",
                ["/orders/ORDE_1"] = """{"id":"ORDE_1","charges":[{"status":"DECLINED"}]}""",
                ["/orders/ORDE_2"] = """{"id":"ORDE_2","charges":[{"status":"PAID"}]}""",
            },
        };

        Assert.Equal("PAID", await Create(handler).GetTransactionStatus("CHEC_1"));
    }

    [Fact]
    public async Task GetTransactionStatus_falls_back_to_the_checkout_status_when_orders_have_no_charges()
    {
        var handler = new Recorder
        {
            ByPath =
            {
                ["/checkouts/CHEC_1"] = """{"id":"CHEC_1","status":"ACTIVE","orders":[{"id":"ORDE_1","charges":[]}]}""",
                ["/orders/ORDE_1"] = """{"id":"ORDE_1","charges":[]}""",
            },
        };

        Assert.Equal("ACTIVE", await Create(handler).GetTransactionStatus("CHEC_1"));
    }

    [Fact]
    public async Task GetTransactionStatus_escapes_the_id()
    {
        var handler = new Recorder { Response = CheckoutCreated };

        await Create(handler).GetTransactionStatus("../orders/x");

        Assert.Equal("/checkouts/..%2Forders%2Fx", handler.Request!.RequestUri!.AbsolutePath);
    }
}
