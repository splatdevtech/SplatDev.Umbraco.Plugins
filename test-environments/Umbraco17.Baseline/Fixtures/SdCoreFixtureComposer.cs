using SplatDev.Umbraco.Themes.Base.Composers;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.ContentEditing;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;

namespace Umbraco17.Baseline.Fixtures;

/// <summary>
/// Seeds the page <c>tools/sd-core-smoke.sh</c> and <c>tools/capture-dashboards/sd-core-check.mjs</c>
/// check: one kit page on <c>/Views/SdKit/_SdLayout.cshtml</c> that renders every Themes.Base core tag
/// with slotted probe text. Test site only, and only when <c>SD_CORE_FIXTURE=1</c>. Idempotent: the
/// template, type and page have fixed keys and are skipped when they exist (the template's content is
/// rewritten if it drifted from <see cref="TemplateContent"/>).
///
///   template  sdCoreProbe  (Layout = _SdLayout, every core tag)
///   doc type  sdCoreProbe  (varies by culture; composed of siteRoot + sdBrandSettings)
///   page      SD Core Probe (published en-US and pt-BR, brandPrimary #8056D1)
///             domains /sd-core-probe = en-US, /sd-core-probe-pt = pt-BR
///
/// Runs after Base's schema install (it needs sdBrandSettings) and after the GraphQL fixture (it needs
/// pt-BR and the published kit courses the in-page gql check reads).
/// </summary>
[ComposeAfter(typeof(BaseThemeComposer))]
[ComposeAfter(typeof(GraphQLSmokeFixtureComposer))]
public sealed class SdCoreFixtureComposer : IComposer
{
    public const string EnvVar = "SD_CORE_FIXTURE";

    public void Compose(IUmbracoBuilder builder)
    {
        if (Environment.GetEnvironmentVariable(EnvVar) != "1")
        {
            return;
        }

        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, SdCoreFixtureSeeder>();
    }
}

public sealed class SdCoreFixtureSeeder(
    ILanguageService languageService,
    ITemplateService templateService,
    IContentTypeService contentTypeService,
    IContentService contentService,
    IDomainService domainService,
    IRuntimeState runtimeState,
    IShortStringHelper shortStringHelper,
    ILogger<SdCoreFixtureSeeder> logger)
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    private static readonly Guid TemplateKey = new("5dc0e000-7a11-4b2e-9c3d-0000000000a1");
    private static readonly Guid TypeKey = new("5dc0e000-7a11-4b2e-9c3d-0000000000a2");
    internal static readonly Guid PageKey = new("5dc0e000-7a11-4b2e-9c3d-0000000000a3");

    private const string Alias = "sdCoreProbe";
    private const string En = "en-US";
    private const string Pt = "pt-BR";
    public const string BrandPrimary = "#8056D1";

    /// <summary>
    /// Every core tag with slotted probe text. The course article sits in sd-section's default slot:
    /// sd-section has no "items" slot, and an element assigned to a slot that does not exist is not
    /// rendered, so the fallback check would pass on invisible markup.
    /// </summary>
    internal const string TemplateContent = """
        @inherits Umbraco.Cms.Web.Common.Views.UmbracoViewPage
        @{
            Layout = "/Views/SdKit/_SdLayout.cshtml";
        }
        <sd-section id="probe-section">
            <span slot="eyebrow">probe-eyebrow</span>
            <h2 slot="title">probe-title</h2>
            <p slot="lead">probe-lead</p>
            <p>probe-body</p>
            <sd-button slot="actions" href="#probe-courses">probe-button</sd-button>
        </sd-section>
        <sd-marquee id="probe-marquee"><span>probe-marquee</span></sd-marquee>
        <sd-before-after id="probe-before-after">
            <div slot="before">probe-before</div>
            <div slot="after">probe-after</div>
        </sd-before-after>
        <sd-faq id="probe-faq">
            <sd-faq-item><span slot="question">probe-faq-q1</span><p>probe-faq-a1</p></sd-faq-item>
            <sd-faq-item><span slot="question">probe-faq-q2</span><p>probe-faq-a2</p></sd-faq-item>
        </sd-faq>
        <sd-store-badges id="probe-badges" ios-href="https://apps.apple.com/app/id000000000"></sd-store-badges>
        <sd-section id="probe-courses">
            <h2 slot="title">probe-courses-title</h2>
            <article class="probe-course"><h3>probe-course-server</h3></article>
        </sd-section>
        """;

    public async Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
    {
        if (runtimeState.Level != RuntimeLevel.Run)
        {
            return;
        }

        if (await languageService.GetAsync(Pt) is null)
        {
            logger.LogError("SD core fixture: language {Culture} is missing; run with GRAPHQL_SMOKE_FIXTURE=1 as well", Pt);
            return;
        }

        var siteRoot = contentTypeService.Get("siteRoot");
        var brand = contentTypeService.Get("sdBrandSettings");
        if (siteRoot is null || brand is null)
        {
            // Base's YAML installs these. If they are missing its install failed or was skipped by
            // a stale config/themes/base/umbraco.yml.done sentinel; the log says which.
            logger.LogError(
                "SD core fixture: composition missing (siteRoot={SiteRoot}, sdBrandSettings={Brand}); not seeding",
                siteRoot is not null, brand is not null);
            return;
        }

        var template = await EnsureTemplateAsync();
        EnsureType(template, siteRoot, brand);
        EnsurePage(template);
        await EnsureDomainsAsync();

        logger.LogInformation("SD core fixture: seeded");
    }

    private async Task<ITemplate> EnsureTemplateAsync()
    {
        if (await templateService.GetAsync(TemplateKey) is { } existing)
        {
            if (existing.Content != TemplateContent)
            {
                existing.Content = TemplateContent;
                var updated = await templateService.UpdateAsync(existing, Constants.Security.SuperUserKey);
                if (!updated.Success)
                {
                    throw new InvalidOperationException($"SD core fixture: updating the template failed: {updated.Status}");
                }
            }

            return existing;
        }

        var created = await templateService.CreateAsync("SD Core Probe", Alias, TemplateContent, Constants.Security.SuperUserKey, TemplateKey);
        if (!created.Success || created.Result is null)
        {
            throw new InvalidOperationException($"SD core fixture: creating the template failed: {created.Status}");
        }

        return created.Result;
    }

    private void EnsureType(ITemplate template, IContentType siteRoot, IContentType brand)
    {
        if (contentTypeService.Get(TypeKey) is not null)
        {
            return;
        }

        var type = new ContentType(shortStringHelper, Constants.System.Root)
        {
            Key = TypeKey,
            Alias = Alias,
            Name = "SD Core Probe",
            Icon = "icon-lab",
            AllowedAsRoot = true,
            Variations = ContentVariation.Culture,
            AllowedTemplates = [template],
        };
        type.SetDefaultTemplate(template);
        type.AddContentType(siteRoot);
        type.AddContentType(brand);

        contentTypeService.Save(type);
    }

    private void EnsurePage(ITemplate template)
    {
        if (contentService.GetById(PageKey) is not null)
        {
            return;
        }

        var content = contentService.Create("SD Core Probe", Constants.System.Root, Alias);
        content.Key = PageKey;
        content.TemplateId = template.Id;
        content.SetCultureName("SD Core Probe", En);
        content.SetCultureName("SD Core Probe PT", Pt);
        content.SetValue("siteName", "SD Core Probe Site");
        content.SetValue("brandPrimary", BrandPrimary);

        // On Umbraco 17 Publish does not save, so Save first and check both.
        var saved = contentService.Save(content);
        if (!saved.Success)
        {
            throw new InvalidOperationException($"SD core fixture: saving the probe page failed: {saved.Result}");
        }

        var published = contentService.Publish(content, [En, Pt]);
        if (!published.Success)
        {
            throw new InvalidOperationException($"SD core fixture: publishing the probe page failed: {published.Result}");
        }
    }

    private async Task EnsureDomainsAsync()
    {
        if ((await domainService.GetAssignedDomainsAsync(PageKey, includeWildcards: false)).Any())
        {
            return;
        }

        var result = await domainService.UpdateDomainsAsync(PageKey, new DomainsUpdateModel
        {
            DefaultIsoCode = En,
            Domains =
            [
                new DomainModel { DomainName = "/sd-core-probe", IsoCode = En },
                new DomainModel { DomainName = "/sd-core-probe-pt", IsoCode = Pt },
            ],
        });
        if (!result.Success)
        {
            throw new InvalidOperationException($"SD core fixture: assigning domains failed: {result.Status}");
        }
    }
}
