using SplatDev.Payments.Stripe.Services;
using Xunit;

namespace SplatDev.Payments.Stripe.Tests;

public class StripeAmountTests
{
    [Theory]
    [InlineData("usd", "49.99", 4999)]
    [InlineData("BRL", "299.90", 29990)]
    [InlineData("usd", "0.295", 30)]        // rounds instead of truncating
    [InlineData("jpy", "1000", 1000)]       // zero-decimal: not multiplied
    [InlineData("KRW", "15000", 15000)]
    [InlineData("clp", "999.5", 1000)]
    [InlineData("kwd", "10", 10000)]        // three-decimal
    [InlineData("bhd", "1.234", 1230)]      // three-decimal amounts must end in 0
    [InlineData("isk", "5", 500)]           // zero-decimal in practice, two-decimal on the API
    [InlineData("ugx", "5", 500)]
    public void Converts_to_the_currency_minor_unit(string currency, string amount, long expected)
    {
        Assert.Equal(expected, StripeAmount.ToMinorUnits(decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), currency));
    }

    [Fact]
    public void Rejects_a_missing_currency()
    {
        Assert.Throws<ArgumentException>(() => StripeAmount.ToMinorUnits(10m, " "));
    }
}
