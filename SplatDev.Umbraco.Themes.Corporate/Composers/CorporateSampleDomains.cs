using Microsoft.Extensions.Logging;
using Umbraco.Cms.Core.Models.ContentEditing;
using Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Themes.Corporate.Composers;

/// <summary>
/// Gives the sample site's languages a URL. Umbraco routes only the default language of a site
/// without domains, so after the sample content is created its es-ES and pt-BR pages answer 404.
/// </summary>
public interface ICorporateSampleDomains
{
    Task<SampleDomainsOutcome> AssignAsync(CancellationToken cancellationToken);
}

/// <summary>What <see cref="ICorporateSampleDomains.AssignAsync"/> did.</summary>
public enum SampleDomainsOutcome
{
    /// <summary>Nothing was assigned and it may be tried again on the next start.</summary>
    NotDone = 0,

    /// <summary>The sample's culture domains were assigned.</summary>
    Assigned,

    /// <summary>The site already had domains, so none were assigned, and none will be.</summary>
    SiteHasDomains,
}

/// <summary>
/// Assigns relative culture domains (<c>/es</c>, <c>/pt</c>, and <c>/en</c> when en-US is not the
/// default) to the sample's <c>corpRoot</c>, and the default language to the root itself, so the
/// default language stays at <c>/</c>.
/// </summary>
/// <remarks>
/// Runs on startup while the sample content is on and <c>domains.done</c> is absent. Changes
/// nothing on a site that already has any domain, on a site without exactly one <c>corpRoot</c>
/// at the root, or for a language the site does not have.
/// </remarks>
internal sealed class CorporateSampleDomains : ICorporateSampleDomains
{
    public const string RootTypeAlias = "corpRoot";

    /// <summary>The kit's languages and the path prefix each gets when it is not the default.</summary>
    public static readonly IReadOnlyDictionary<string, string> Prefixes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        ["en-US"] = "/en",
        ["es-ES"] = "/es",
        ["pt-BR"] = "/pt",
    };

    private readonly IDomainService _domainService;
    private readonly IContentService _contentService;
    private readonly ILanguageService _languageService;
    private readonly ILogger<CorporateSampleDomains> _logger;

    public CorporateSampleDomains(
        IDomainService domainService,
        IContentService contentService,
        ILanguageService languageService,
        ILogger<CorporateSampleDomains> logger)
    {
        _domainService = domainService ?? throw new ArgumentNullException(nameof(domainService));
        _contentService = contentService ?? throw new ArgumentNullException(nameof(contentService));
        _languageService = languageService ?? throw new ArgumentNullException(nameof(languageService));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<SampleDomainsOutcome> AssignAsync(CancellationToken cancellationToken)
    {
        try
        {
            return await AssignCoreAsync();
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Runs at startup: never let a domain problem take the site down.
            _logger.LogError(ex, "Corporate kit: could not assign sample culture domains; add them under Culture and Hostnames on the home page.");
            return SampleDomainsOutcome.NotDone;
        }
    }

    private async Task<SampleDomainsOutcome> AssignCoreAsync()
    {
        if ((await _domainService.GetAllAsync(includeWildcards: true)).Any())
        {
            _logger.LogInformation("Corporate kit: the site already has domains; sample culture domains not assigned.");
            return SampleDomainsOutcome.SiteHasDomains;
        }

        var roots = _contentService.GetRootContent()
            .Where(c => string.Equals(c.ContentType.Alias, RootTypeAlias, StringComparison.OrdinalIgnoreCase))
            .ToList();
        if (roots.Count != 1)
        {
            _logger.LogInformation(
                "Corporate kit: found {Count} {Alias} root nodes, expected one; sample culture domains not assigned.",
                roots.Count, RootTypeAlias);
            return SampleDomainsOutcome.NotDone;
        }

        var defaultIso = await _languageService.GetDefaultIsoCodeAsync();
        var siteLanguages = (await _languageService.GetAllAsync()).Select(l => l.IsoCode).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var domains = Prefixes
            .Where(p => siteLanguages.Contains(p.Key) && !string.Equals(p.Key, defaultIso, StringComparison.OrdinalIgnoreCase))
            .Select(p => new DomainModel { DomainName = p.Value, IsoCode = p.Key })
            .ToList();
        if (domains.Count == 0)
            return SampleDomainsOutcome.NotDone;

        var result = await _domainService.UpdateDomainsAsync(roots[0].Key, new DomainsUpdateModel
        {
            DefaultIsoCode = defaultIso,
            Domains = domains,
        });

        if (result.Success)
        {
            _logger.LogInformation(
                "Corporate kit: assigned sample culture domains {Domains} to '{Root}'.",
                string.Join(", ", domains.Select(d => $"{d.DomainName}={d.IsoCode}")), roots[0].Name);
            return SampleDomainsOutcome.Assigned;
        }

        _logger.LogWarning(
            "Corporate kit: could not assign sample culture domains ({Status}); it will be tried again on the next start, "
            + "or add them under Culture and Hostnames on the home page.",
            result.Status);
        return SampleDomainsOutcome.NotDone;
    }
}
