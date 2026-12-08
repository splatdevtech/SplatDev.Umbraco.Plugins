namespace SplatDev.Payments.Stripe.Services;

/// <summary>
/// Converts a decimal amount into the minor unit Stripe expects for its currency.
/// </summary>
/// <remarks>
/// Stripe takes every amount in the currency's smallest unit, and that unit is not always
/// a hundredth: 10 USD is <c>1000</c>, but 10 JPY is <c>10</c> and 10 KWD is <c>10000</c>.
/// Multiplying by 100 regardless charged ¥100,000 for a ¥1,000 checkout.
/// See https://docs.stripe.com/currencies#minor-units.
/// </remarks>
public static class StripeAmount
{
    // ISK and UGX are zero-decimal in practice but Stripe keeps them in two-decimal form
    // for backward compatibility, so they are deliberately absent here.
    private static readonly HashSet<string> ZeroDecimal = new(StringComparer.OrdinalIgnoreCase)
    {
        "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "vnd", "vuv", "xaf", "xof", "xpf",
    };

    // Stripe requires three-decimal amounts to end in 0, i.e. to be a whole hundredth.
    private static readonly HashSet<string> ThreeDecimal = new(StringComparer.OrdinalIgnoreCase)
    {
        "bhd", "jod", "kwd", "omr", "tnd",
    };

    public static long ToMinorUnits(decimal amount, string currency)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(currency);

        if (ZeroDecimal.Contains(currency))
            return (long)Math.Round(amount, 0, MidpointRounding.AwayFromZero);

        if (ThreeDecimal.Contains(currency))
            return (long)Math.Round(amount * 100, 0, MidpointRounding.AwayFromZero) * 10;

        return (long)Math.Round(amount * 100, 0, MidpointRounding.AwayFromZero);
    }
}
