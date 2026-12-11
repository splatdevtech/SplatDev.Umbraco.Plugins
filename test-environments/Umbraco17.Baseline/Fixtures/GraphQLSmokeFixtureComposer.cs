using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;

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
    }
}

public sealed class GraphQLSmokeFixtureSeeder(
    ILanguageService languageService,
    IContentTypeService contentTypeService,
    IDataTypeService dataTypeService,
    IContentService contentService,
    IShortStringHelper shortStringHelper,
    ILogger<GraphQLSmokeFixtureSeeder> logger)
    : INotificationAsyncHandler<UmbracoApplicationStartedNotification>
{
    private static readonly Guid FolderType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c01");
    private static readonly Guid CourseType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c02");
    private static readonly Guid TestimonialType = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7c03");

    private static readonly Guid FolderA = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d01");
    private static readonly Guid FolderB = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d02");
    private static readonly Guid CourseDraft = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d03");
    private static readonly Guid CourseBilingual = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d04");
    private static readonly Guid CourseEnglishOnly = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d05");
    private static readonly Guid TestimonialPublished = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d06");
    private static readonly Guid TestimonialDraft = new("6a1f0c3e-0f6e-4a51-9f63-2d1b5e0a7d07");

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

        logger.LogInformation("GraphQL smoke fixture: seeded");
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
        (string Alias, string Name, ContentVariation Variation)[] properties, IDataType textstring, IContentType[] allowedChildren)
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
                new PropertyType(shortStringHelper, textstring, propAlias) { Name = propName, Variations = propVariation },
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

    private void EnsureCourse(Guid key, int parentId, string category, Dictionary<string, string> names, string[] publish)
    {
        if (contentService.GetById(key) is not null)
        {
            return;
        }

        var content = contentService.Create(names[En], parentId, "kitCourse");
        content.Key = key;
        content.SetValue("category", category);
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
