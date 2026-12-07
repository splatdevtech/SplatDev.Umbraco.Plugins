using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using SplatDev.Umbraco.Plugins.Payments.BancoInter.Services;
using Xunit;

namespace SplatDev.Umbraco.Plugins.Payments.BancoInter.Tests;

public class BancoInterConfigurationTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("inter-cert-").FullName;

    public void Dispose() => Directory.Delete(_dir, recursive: true);

    private static IConfiguration Config(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.ToDictionary(v => $"BancoInter:{v.Key}", v => v.Value))
            .Build();

    [Theory]
    [InlineData(null, null, true)]            // nothing set: never production by accident
    [InlineData("true", null, true)]
    [InlineData("false", null, false)]
    [InlineData(null, "sandbox", true)]       // the README's documented key
    [InlineData(null, "production", false)]
    [InlineData(null, "Production", false)]
    [InlineData("true", "production", true)]  // explicit Sandbox wins
    public void IsSandbox_honours_Sandbox_then_Environment(string? sandbox, string? environment, bool expected)
    {
        BancoInterConfiguration.IsSandbox(Config(("Sandbox", sandbox), ("Environment", environment)))
            .Should().Be(expected);
    }

    [Fact]
    public void No_certificate_configured_gives_a_handler_without_one()
    {
        using var handler = BancoInterConfiguration.CreatePrimaryHandler(Config());

        handler.ClientCertificates.Count.Should().Be(0);
    }

    [Fact]
    public void Pem_pair_as_Inter_issues_it_is_attached_with_its_private_key()
    {
        var (certPath, keyPath, thumbprint) = WritePemPair();

        using var handler = BancoInterConfiguration.CreatePrimaryHandler(
            Config(("CertificatePath", certPath), ("CertificateKeyPath", keyPath)));

        handler.ClientCertificateOptions.Should().Be(ClientCertificateOption.Manual);
        var cert = handler.ClientCertificates.Cast<X509Certificate2>().Should().ContainSingle().Subject;
        cert.Thumbprint.Should().Be(thumbprint);
        cert.HasPrivateKey.Should().BeTrue();
    }

    [Fact]
    public void Pfx_with_password_is_attached()
    {
        using var source = CreateCertificate();
        var pfxPath = Path.Combine(_dir, "inter.pfx");
        File.WriteAllBytes(pfxPath, source.Export(X509ContentType.Pkcs12, "s3cret"));

        using var handler = BancoInterConfiguration.CreatePrimaryHandler(
            Config(("CertificatePath", pfxPath), ("CertificatePassword", "s3cret")));

        var cert = handler.ClientCertificates.Cast<X509Certificate2>().Should().ContainSingle().Subject;
        cert.Thumbprint.Should().Be(source.Thumbprint);
        cert.HasPrivateKey.Should().BeTrue();
    }

    [Fact]
    public void Missing_certificate_file_fails_loudly_rather_than_calling_without_it()
    {
        var act = () => BancoInterConfiguration.LoadCertificate(
            Config(("CertificatePath", Path.Combine(_dir, "nope.crt"))));

        act.Should().Throw<FileNotFoundException>().WithMessage("*BancoInter:CertificatePath*");
    }

    [Fact]
    public void Missing_key_file_fails_loudly()
    {
        var (certPath, _, _) = WritePemPair();

        var act = () => BancoInterConfiguration.LoadCertificate(
            Config(("CertificatePath", certPath), ("CertificateKeyPath", Path.Combine(_dir, "nope.key"))));

        act.Should().Throw<FileNotFoundException>().WithMessage("*BancoInter:CertificateKeyPath*");
    }

    private (string CertPath, string KeyPath, string Thumbprint) WritePemPair()
    {
        using var rsa = RSA.Create(2048);
        using var cert = CreateCertificate(rsa);
        var certPath = Path.Combine(_dir, "inter.crt");
        var keyPath = Path.Combine(_dir, "inter.key");
        File.WriteAllText(certPath, cert.ExportCertificatePem());
        File.WriteAllText(keyPath, rsa.ExportPkcs8PrivateKeyPem());
        return (certPath, keyPath, cert.Thumbprint);
    }

    private static X509Certificate2 CreateCertificate(RSA? rsa = null)
    {
        rsa ??= RSA.Create(2048);
        var request = new CertificateRequest("CN=inter-test", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        return request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
    }
}
