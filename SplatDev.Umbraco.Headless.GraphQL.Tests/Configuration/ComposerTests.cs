using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Composers;
using global::Umbraco.Cms.Core.DependencyInjection;

namespace SplatDev.Umbraco.Headless.GraphQL.Tests.Configuration;

internal sealed class CapturingLoggerFactory : ILoggerFactory, ILogger
{
    public List<(LogLevel Level, string Message)> Entries { get; } = [];

    public ILogger CreateLogger(string categoryName) => this;

    public void AddProvider(ILoggerProvider provider) { }

    public void Dispose() { }

    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
        Entries.Add((logLevel, formatter(state, exception)));
}

public class ComposerTests
{
    private const string Key = "0123456789abcdef0123456789abcdef";
    private const string Secret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    private static CapturingLoggerFactory Compose(params (string Key, string Value)[] settings)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(settings.ToDictionary(s => "SplatDev:GraphQL:" + s.Key, s => (string?)s.Value))
            .Build();
        var logs = new CapturingLoggerFactory();
        var builder = new Mock<IUmbracoBuilder>();
        builder.SetupGet(b => b.Services).Returns(new ServiceCollection());
        builder.SetupGet(b => b.Config).Returns(config);
        builder.SetupGet(b => b.BuilderLoggerFactory).Returns(logs);

        new GraphQLComposer().Compose(builder.Object);
        return logs;
    }

    [Theory]
    [InlineData("ApiKey", Key)]
    [InlineData("Secret", Secret)]
    public void OnlyOneCredential_LogsAWarning(string setting, string value)
    {
        var logs = Compose((setting, value));

        var warning = Assert.Single(logs.Entries, e => e.Level == LogLevel.Warning);
        Assert.Contains("ApiKey", warning.Message);
        Assert.Contains("Secret", warning.Message);
    }

    [Fact]
    public void NeitherCredential_LogsNoWarning() =>
        Assert.DoesNotContain(Compose().Entries, e => e.Level >= LogLevel.Warning);

    [Fact]
    public void BothCredentials_LogNoWarning() =>
        Assert.DoesNotContain(Compose(("ApiKey", Key), ("Secret", Secret)).Entries, e => e.Level >= LogLevel.Warning);
}
