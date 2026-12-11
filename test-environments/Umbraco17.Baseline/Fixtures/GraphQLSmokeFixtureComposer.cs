using HotChocolate;
using HotChocolate.Types;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.ContentEditing;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.PublishedCache;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Services.Navigation;
using Umbraco.Cms.Core.Strings;
using Umbraco.Cms.Core.Web;
using Umbraco.Extensions;

namespace Umbraco17.Baseline.Fixtures;

/// <summary>
/// Seeds the content <c>tools/graphql-smoke.sh</c> asserts against. Test site only, and only when
/// <c>GRAPHQL_SMOKE_FIXTURE=1</c>. Idempotent: every type and node has a fixed key and is skipped when
/// it already exists, so a second boot changes nothing.
///
/// Tree (root sort order A, B, then the testimonials):
///   GraphQL Fixture A (kitFixtureFolder, invariant, published)
///     Course Draft        (never published, en-US + pt-BR names)       sort 0
///     Course Bilingual    (published en-US and pt-BR)                   sort 1
///   GraphQL Fixture B (kitFixtureFolder, invariant, published)
///     Course English Only (published en-US; pt-BR saved, not published) sort 0
///   Testimonial Published (kitTestimonial, invariant, published)
///   Testimonial Draft     (kitTestimonial, invariant, never published)
///   GraphQL Fixture Protected (kitFixtureFolder, published; member-only public access rule on it)
///     Course Protected    (published en-US: hidden because an ancestor is protected)
///   Member Holder (kitFixtureMemberHolder, published; `owner` member picker -> fixture member)
///   GraphQL Fixture Domains (kitFixtureDomainFolder, published; domains /fx-en = en-US, /fx-pt = pt-BR)
///     Article Domains     (kitArticle, published en-US "Article Domains" and pt-BR "Artigo Dominios")
///
/// It also adds <c>fixturePreviewProbe</c> to the GraphQL schema (this test site only), the positive
/// control for the preview and public-access checks: whether the /graphql request itself is in preview,
/// whether the tree traversal the kit uses would see the draft course, and whether the protected course
/// really is published and protected.
///
/// The draft course sorts before the bilingual one, so a sort by SortOrder alone (instead of tree
/// order) would put "Course English Only" first, and the smoke script's order check would fail.
/// </summary>
public sealed class GraphQLSmokeFixtureComposer : IComposer
{
    public const string EnvVar = "GRAPHQL_SMOKE_FIXTURE";

    public void Compose(IUmbracoBuilder builder)
    {
        if (Environment.GetEnvironmentVariable(EnvVar) != "1")
        {
            return;
        }

        builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, GraphQLSmokeFixtureSeeder>();
        builder.Services.AddGraphQLServer().AddTypeExtension<GraphQLSmokePreviewProbe>();
    }
}

public sealed record FixturePreviewProbe(bool InPreviewMode, bool TraversalSeesDraftCourse, bool ProtectedCourseIsPublishedAndProtected);

/// <summary>Test-site-only control field; see <see cref="GraphQLSmokeFixtureComposer"/>.</summary>
[ExtendObjectType("Query")]
public sealed class GraphQLSmokePreviewProbe
{
    public FixturePreviewProbe FixturePreviewProbe(
        [Service] IUmbracoContextAccessor umbracoContextAccessor,
        [Service] IPublishedContentCache contentCache,
        [Service] IDocumentNavigationQueryService navigation,
        [Service] IPublishedContentStatusFilteringService statusFiltering,
        [Service] IPublicAccessService publicAccess)
    {
        var inPreview = umbracoContextAccessor.TryGetUmbracoContext(out var context) && context.InPreviewMode;

        // The same traversal PublishedKitContentSource uses: a published root, then the status filter.
        var folder = contentCache.GetById(false, GraphQLSmokeFixtureSeeder.FolderA);
        var seesDraft = folder?.DescendantsOrSelf(navigation, statusFiltering, "en-US")
            .Any(c => c.Key == GraphQLSmokeFixtureSeeder.CourseDraft) ?? false;

        var protectedCourse = contentCache.GetById(false, GraphQLSmokeFixtureSeeder.CourseProtected);
        var protectedAndPublished = protectedCourse is not null
            && protectedCourse.IsPublished("en-US")
            && publicAccess.IsProtected(protectedCourse.Path).Success;

        return new FixturePreviewProbe(inPreview, seesDraft, protectedAndPublished);
    }
}

public sealed class GraphQLSmokeFixtureSeeder(
    ILanguageService languageService,
    IContentTypeService contentTypeService,
    IPublicAccessService publicAccessService,
    IMemberGroupService memberGroupService,
    IMemberService memberService,
    IDomainService domainService,
    IDataTypeService dataTypeService,
    IContentService contentService,
    IShortStringHelper shortStringHelper,
    ILogger<GraphQLSmokeFixtureSeeder> logger)
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    private static readonly Guid FolderType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c01");
    private static readonly Guid CourseType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c02");
    private static readonly Guid TestimonialType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c03");
    private static readonly Guid MemberHolderType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c04");
    private static readonly Guid ArticleType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c05");
    private static readonly Guid DomainFolderType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c06");

    internal static readonly Guid FolderA = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d01");
    private static readonly Guid FolderB = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d02");
    internal static readonly Guid CourseDraft = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d03");
    private static readonly Guid CourseBilingual = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d04");
    private static readonly Guid CourseEnglishOnly = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d05");
    private static readonly Guid TestimonialPublished = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d06");
    private static readonly Guid TestimonialDraft = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d07");
    private static readonly Guid FolderProtected = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d08");
    internal static readonly Guid CourseProtected = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d09");
    internal static readonly Guid MemberHolder = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d0a");
    private static readonly Guid FolderDomains = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d0b");
    private static readonly Guid ArticleDomains = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d0c");

    private const string MemberGroup = "GraphQL Fixture Members";
    private const string MemberUsername = "graphql-fixture-member";

    private const string En = "en-US";
    private const string Pt = "pt-BR";

    public async Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
    {
        await EnsureLanguageAsync("es-ES", "Spanish (Spain)");
        await EnsureLanguageAsync(Pt, "Portuguese (Brazil)");

        var textstring = await dataTypeService.GetAsync(Constants.DataTypes.Guids.TextstringGuid)
            ?? throw new InvalidOperationException("Textstring data type not found.");

        var course = EnsureType(CourseType, "kitCourse", "Kit Course", ContentVariation.Culture, allowedAsRoot: true,
            [("category", "Category", ContentVariation.Nothing), ("summary", "Summary", ContentVariation.Culture)], textstring, []);
        var testimonial = EnsureType(TestimonialType, "kitTestimonial", "Kit Testimonial", ContentVariation.Nothing, allowedAsRoot: true,
            [("quote", "Quote", ContentVariation.Nothing), ("authorName", "Author Name", ContentVariation.Nothing)], textstring, []);
        EnsureType(FolderType, "kitFixtureFolder", "Kit Fixture Folder", ContentVariation.Nothing, allowedAsRoot: true,
            [], textstring, [course, testimonial]);

        EnsureInvariant(FolderA, "GraphQL Fixture A", "kitFixtureFolder", Constants.System.Root, new(), publish: true);
        EnsureInvariant(FolderB, "GraphQL Fixture B", "kitFixtureFolder", Constants.System.Root, new(), publish: true);

        var a = contentService.GetById(FolderA)!.Id;
        var b = contentService.GetById(FolderB)!.Id;

        EnsureCourse(CourseDraft, a, "fixture-draft",
            new() { [En] = "Course Draft", [Pt] = "Curso Rascunho" }, publish: []);
        EnsureCourse(CourseBilingual, a, "fixture-bilingual",
            new() { [En] = "Course Bilingual", [Pt] = "Curso Bilingue" }, publish: [En, Pt]);
        EnsureCourse(CourseEnglishOnly, b, "fixture-english",
            new() { [En] = "Course English Only", [Pt] = "Curso So Ingles" }, publish: [En]);

        EnsureInvariant(TestimonialPublished, "Testimonial Published", "kitTestimonial", Constants.System.Root,
            new() { ["quote"] = "Published quote", ["authorName"] = "Ada Published" }, publish: true);
        EnsureInvariant(TestimonialDraft, "Testimonial Draft", "kitTestimonial", Constants.System.Root,
            new() { ["quote"] = "Draft quote", ["authorName"] = "Bob Draft" }, publish: false);

        // Public access: a member-only rule on a folder protects the published course under it.
        EnsureInvariant(FolderProtected, "GraphQL Fixture Protected", "kitFixtureFolder", Constants.System.Root, new(), publish: true);
        EnsureCourse(CourseProtected, contentService.GetById(FolderProtected)!.Id, "fixture-protected",
            new() { [En] = "Course Protected" }, publish: [En]);
        await EnsureProtectedAsync(FolderProtected, loginAndErrorPage: FolderA);

        // Member data: a published page whose member picker points at a real member.
        var memberPicker = await dataTypeService.GetAsync(Constants.DataTypes.Guids.MemberPickerGuid)
            ?? throw new InvalidOperationException("Member picker data type not found.");
        EnsureType(MemberHolderType, "kitFixtureMemberHolder", "Kit Fixture Member Holder", ContentVariation.Nothing, allowedAsRoot: true,
            [("owner", "Owner", ContentVariation.Nothing)], memberPicker, []);
        var member = EnsureMember();
        EnsureInvariant(MemberHolder, "Member Holder", "kitFixtureMemberHolder", Constants.System.Root,
            new() { ["owner"] = Udi.Create(Constants.UdiEntityType.Member, member.Key).ToString() }, publish: true);

        // Absolute, culture-correct URLs: a subtree with one domain per culture.
        var article = EnsureType(ArticleType, "kitArticle", "Kit Article", ContentVariation.Culture, allowedAsRoot: false,
            [("summary", "Summary", ContentVariation.Culture)], textstring, []);
        EnsureType(DomainFolderType, "kitFixtureDomainFolder", "Kit Fixture Domain Folder", ContentVariation.Nothing, allowedAsRoot: true,
            [], textstring, [article]);
        EnsureInvariant(FolderDomains, "GraphQL Fixture Domains", "kitFixtureDomainFolder", Constants.System.Root, new(), publish: true);
        await EnsureDomainsAsync(FolderDomains);
        EnsureVariant(ArticleDomains, contentService.GetById(FolderDomains)!.Id, "kitArticle",
            new() { [En] = "Article Domains", [Pt] = "Artigo Dominios" }, publish: [En, Pt]);

        logger.LogInformation("GraphQL smoke fixture: seeded");
    }

    private async Task EnsureProtectedAsync(Guid key, Guid loginAndErrorPage)
    {
        if (await memberGroupService.GetByNameAsync(MemberGroup) is null)
        {
            var group = await memberGroupService.CreateAsync(new MemberGroup { Name = MemberGroup });
            if (!group.Success)
            {
                throw new InvalidOperationException($"GraphQL smoke fixture: creating member group failed: {group.Status}");
            }
        }

        var existing = await publicAccessService.GetEntryByContentKeyWithoutAncestorsAsync(key);
        if (existing.Success && existing.Result is not null)
        {
            return;
        }

        var created = await publicAccessService.CreateAsync(new PublicAccessEntrySlim
        {
            ContentId = key,
            MemberGroupNames = [MemberGroup],
            MemberUserNames = [],
            LoginPageId = loginAndErrorPage,
            ErrorPageId = loginAndErrorPage,
        });
        if (!created.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: protecting the folder failed: {created.Status}");
        }
    }

    private IMember EnsureMember()
    {
        if (memberService.GetByUsername(MemberUsername) is { } existing)
        {
            return existing;
        }

        var member = memberService.CreateMemberWithIdentity(MemberUsername, "graphql-fixture-member@example.invalid", "Fixture Member", Constants.Conventions.MemberTypes.DefaultAlias);
        var saved = memberService.Save(member);
        if (!saved.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: saving the member failed: {saved.Result}");
        }

        return memberService.GetByUsername(MemberUsername)!;
    }

    private async Task EnsureDomainsAsync(Guid key)
    {
        if ((await domainService.GetAssignedDomainsAsync(key, includeWildcards: false)).Any())
        {
            return;
        }

        var result = await domainService.UpdateDomainsAsync(key, new DomainsUpdateModel
        {
            DefaultIsoCode = En,
            Domains =
            [
                new DomainModel { DomainName = "/fx-en", IsoCode = En },
                new DomainModel { DomainName = "/fx-pt", IsoCode = Pt },
            ],
        });
        if (!result.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: assigning domains failed: {result.Status}");
        }
    }

    private async Task EnsureLanguageAsync(string isoCode, string name)
    {
        if (await languageService.GetAsync(isoCode) is not null)
        {
            return;
        }

        var result = await languageService.CreateAsync(new Language(isoCode, name), Constants.Security.SuperUserKey);
        if (!result.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: creating language {isoCode} failed: {result.Status}");
        }
    }

    private IContentType EnsureType(
        Guid key, string alias, string name, ContentVariation variation, bool allowedAsRoot,
        (string Alias, string Name, ContentVariation Variation)[] properties, IDataType dataType, IContentType[] allowedChildren)
    {
        if (contentTypeService.Get(key) is { } existing)
        {
            return existing;
        }

        var type = new ContentType(shortStringHelper, Constants.System.Root)
        {
            Key = key,
            Alias = alias,
            Name = name,
            Icon = "icon-folder",
            AllowedAsRoot = allowedAsRoot,
            Variations = variation,
            AllowedContentTypes = allowedChildren.Select((c, i) => new ContentTypeSort(c.Key, i, c.Alias)).ToList(),
        };

        foreach (var (propAlias, propName, propVariation) in properties)
        {
            type.AddPropertyType(
                new PropertyType(shortStringHelper, dataType, propAlias) { Name = propName, Variations = propVariation },
                "content",
                "Content");
        }

        contentTypeService.Save(type);
        return contentTypeService.Get(key)!;
    }

    private void EnsureInvariant(Guid key, string name, string typeAlias, int parentId, Dictionary<string, string> values, bool publish)
    {
        if (contentService.GetById(key) is not null)
        {
            return;
        }

        var content = contentService.Create(name, parentId, typeAlias);
        content.Key = key;
        foreach (var (alias, value) in values)
        {
            content.SetValue(alias, value);
        }

        SaveAndPublish(content, publish ? [] : null);
    }

    private void EnsureCourse(Guid key, int parentId, string category, Dictionary<string, string> names, string[] publish) =>
        EnsureVariant(key, parentId, "kitCourse", names, publish, ("category", category));

    private void EnsureVariant(Guid key, int parentId, string typeAlias, Dictionary<string, string> names, string[] publish,
        params (string Alias, string Value)[] invariantValues)
    {
        if (contentService.GetById(key) is not null)
        {
            return;
        }

        var content = contentService.Create(names[En], parentId, typeAlias);
        content.Key = key;
        foreach (var (alias, value) in invariantValues)
        {
            content.SetValue(alias, value);
        }

        foreach (var (culture, name) in names)
        {
            content.SetCultureName(name, culture);
            content.SetValue("summary", $"{name} summary", culture);
        }

        SaveAndPublish(content, publish.Length == 0 ? null : publish);
    }

    /// <summary>
    /// On Umbraco 17 Publish does not save, so Save first. <paramref name="cultures"/> null means save only;
    /// an empty array publishes invariant content.
    /// </summary>
    private void SaveAndPublish(IContent content, string[]? cultures)
    {
        var saved = contentService.Save(content);
        if (!saved.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: saving '{content.Name}' failed: {saved.Result}");
        }

        if (cultures is null)
        {
            return;
        }

        var published = contentService.Publish(content, cultures);
        if (!published.Success)
        {
            throw new InvalidOperationException($"GraphQL smoke fixture: publishing '{content.Name}' failed: {published.Result}");
        }
    }
}
