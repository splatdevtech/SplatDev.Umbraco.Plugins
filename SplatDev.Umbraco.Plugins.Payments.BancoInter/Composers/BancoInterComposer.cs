using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Plugins.Payments.BancoInter.Models;
using SplatDev.Umbraco.Plugins.Payments.BancoInter.Services;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using SplatDev.Umbraco.Plugins.Payments.BancoInter.Components;
using SplatDev.Umbraco.Plugins.Payments.BancoInter.Persistence;

namespace SplatDev.Umbraco.Plugins.Payments.BancoInter.Composers;

public class BancoInterComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddMemoryCache();
        builder.Services.AddHttpClient("BancoInter")
            // Inter requires mutual TLS on every call, token included. The certificate was
            // read from configuration but never attached, so every request was refused.
            .ConfigurePrimaryHttpMessageHandler(sp =>
                BancoInterConfiguration.CreatePrimaryHandler(sp.GetRequiredService<IConfiguration>()));

        builder.Services.AddScoped<IBancoInterAuthService, BancoInterAuthService>();
        builder.Services.AddScoped<IBancoInterPixService, BancoInterPixService>();
        builder.Services.AddScoped<IBancoInterBoletoService, BancoInterBoletoService>();
        builder.Services.AddScoped<IBancoInterBankingService, BancoInterBankingService>();

        builder.Services.AddDbContext<BancoInterDbContext>(options =>
            SplatDevDbContextConfig.UseUmbracoDatabase(options, builder.Config));

        builder.Components().Append<PaymentsBancoInterSchemaComponent>();
    }
}
