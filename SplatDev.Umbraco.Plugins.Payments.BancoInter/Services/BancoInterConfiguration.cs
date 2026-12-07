using System.Security.Cryptography.X509Certificates;
using Microsoft.Extensions.Configuration;

namespace SplatDev.Umbraco.Plugins.Payments.BancoInter.Services;

/// <summary>
/// Reads the <c>BancoInter</c> configuration section the same way everywhere: which
/// environment to call, and the client certificate Inter requires on every request.
/// </summary>
public static class BancoInterConfiguration
{
    public const string Section = "BancoInter";

    /// <summary>
    /// True unless production is asked for explicitly. <c>Sandbox</c> (true/false) wins;
    /// otherwise <c>Environment</c> ("sandbox" / "production"), which is what the README
    /// documents. With neither set this is the sandbox, so a half-configured site can
    /// never reach Inter's production API by accident.
    /// </summary>
    public static bool IsSandbox(IConfiguration configuration)
    {
        if (bool.TryParse(configuration[$"{Section}:Sandbox"], out var sandbox))
            return sandbox;

        var environment = configuration[$"{Section}:Environment"];
        if (!string.IsNullOrWhiteSpace(environment))
            return !environment.Trim().Equals("production", StringComparison.OrdinalIgnoreCase);

        return true;
    }

    /// <summary>
    /// Loads the client certificate from configuration, or returns null when none is set.
    /// Inter issues a PEM pair (<c>CertificatePath</c> = .crt, <c>CertificateKeyPath</c> = .key);
    /// a PKCS#12 bundle (<c>CertificatePath</c> = .pfx/.p12 plus <c>CertificatePassword</c>) also works.
    /// </summary>
    public static X509Certificate2? LoadCertificate(IConfiguration configuration)
    {
        var certPath = configuration[$"{Section}:CertificatePath"];
        if (string.IsNullOrWhiteSpace(certPath))
            return null;

        if (!File.Exists(certPath))
            throw new FileNotFoundException(
                $"Banco Inter client certificate not found at '{certPath}' ({Section}:CertificatePath).", certPath);

        var keyPath = configuration[$"{Section}:CertificateKeyPath"];
        if (!string.IsNullOrWhiteSpace(keyPath))
        {
            if (!File.Exists(keyPath))
                throw new FileNotFoundException(
                    $"Banco Inter certificate key not found at '{keyPath}' ({Section}:CertificateKeyPath).", keyPath);

            // A key loaded from PEM is ephemeral, and SslStream on Windows refuses to use one
            // for a client certificate. Round-tripping through PKCS#12 gives it a usable key.
            using var pem = X509Certificate2.CreateFromPemFile(certPath, keyPath);
            return LoadPkcs12(pem.Export(X509ContentType.Pkcs12), null);
        }

        return LoadPkcs12(File.ReadAllBytes(certPath), configuration[$"{Section}:CertificatePassword"]);
    }

    /// <summary>
    /// The primary handler for the "BancoInter" HttpClient, carrying the client certificate
    /// when one is configured. Without it Inter refuses the TLS handshake on every call.
    /// </summary>
    public static HttpClientHandler CreatePrimaryHandler(IConfiguration configuration)
    {
        var handler = new HttpClientHandler();
        var certificate = LoadCertificate(configuration);
        if (certificate is not null)
        {
            handler.ClientCertificateOptions = ClientCertificateOption.Manual;
            handler.ClientCertificates.Add(certificate);
        }
        return handler;
    }

    private static X509Certificate2 LoadPkcs12(byte[] data, string? password) =>
#if NET9_0_OR_GREATER
        X509CertificateLoader.LoadPkcs12(data, password, X509KeyStorageFlags.Exportable);
#else
        new(data, password, X509KeyStorageFlags.Exportable);
#endif
}
