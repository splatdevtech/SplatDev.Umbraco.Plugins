namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Models;

public class PagSeguroConfig
{
    /// <summary>
    /// PagBank API token (Bearer). Generate it in PagBank under
    /// Perfis de Integração › Vendedor › Credenciais. Tokens from the legacy v2 API are refused.
    /// </summary>
    public string Token { get; set; } = string.Empty;

    /// <summary>True sends calls to sandbox.api.pagseguro.com; false (the default) to api.pagseguro.com.</summary>
    public bool Sandbox { get; set; }
}
