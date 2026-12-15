using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using SplatDev.Umbraco.Headless.GraphQL.Kit;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Composers;
using SplatDev.Umbraco.Themes.Base.Kits;
using SplatDev.Umbraco.Themes.Corporate.Composers;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using YamlDotNet.RepresentationModel;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

/// <summary>
/// The Corporate 2.0 kit schema (Config/umbraco.yml) and the composer that installs it through
/// Base's <see cref="KitInstaller"/>.
/// </summary>
public sealed class CorporateSchemaTests : IDisposable
{
    private static readonly Assembly CorporateAssembly = typeof(CorporateThemeComposer).Assembly;
    private static readonly Assembly BaseAssembly = typeof(KitInstaller).Assembly;
    private const string SchemaResource = "SplatDev.Umbraco.Themes.Corporate.Config.umbraco.yml";

    /// <summary>The pages under the root. The root itself is the home page.</summary>
    private static readonly string[] PageTypes =
    {
        "corpAbout", "corpServices", "corpTeam", "corpContact", "corpPage",
        "corpWorkList", "corpInsightsList",
    };

    private static readonly string[] KitTypes = { "kitCaseStudy", "kitArticle", "kitTestimonial" };

    private static readonly string[] ElementTypes = { "corpServiceItem", "corpStatItem", "corpLogoItem", "corpTeamMember" };

    private static readonly string[] BlockLists = { "corpServices", "corpStats", "corpLogos", "corpTeam" };

    /// <summary>Template alias → the view under Views/CorpKit/Pages it wraps.</summary>
    private static readonly Dictionary<string, string> Templates = new()
    {
        ["corpHome"] = "Home",
        ["corpAbout"] = "About",
        ["corpServices"] = "Services",
        ["corpTeam"] = "Team",
        ["corpContact"] = "Contact",
        ["corpPage"] = "Page",
        ["corpWorkList"] = "WorkList",
        ["corpCaseStudy"] = "CaseStudy",
        ["corpInsightsList"] = "InsightsList",
        ["corpArticle"] = "Article",
    };

    private static readonly string[] Cultures = { "en-US", "es-ES", "pt-BR" };

    private static readonly string[] RequiredDictionaryKeys =
    {
        "Corp.LearnMore", "Corp.AllServices", "Corp.SeeAllWork", "Corp.SeeAllInsights", "Corp.ReadMore",
        "Corp.Filter.All", "Corp.Filter.Label", "Corp.Error.LoadFailed", "Corp.Work.Empty",
        "Corp.Insights.Title", "Corp.Work.Title", "Corp.TrustedBy",
        "Corp.Consent.Message", "Corp.Consent.Accept", "Corp.Consent.Reject", "Corp.Consent.Label",
        "Corp.Footer.Rights",
        // Labels for the sample content's industry filter values (Task 6).
        "Corp.Industry.Retail", "Corp.Industry.Health", "Corp.Industry.Finance",
    };

    /// <summary>Data types whose values are never translated.</summary>
    private static readonly HashSet<string> InvariantDataTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "imagePicker", "multiImagePicker", "corpDate", "toggle", "corpLogos",
    };

    /// <summary>Text data types: their values vary by culture unless listed in <see cref="InvariantTextAliases"/>.</summary>
    private static readonly HashSet<string> TextDataTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "textString", "textStringShort", "textArea", "richTextEditor",
    };

    /// <summary>Text properties that are filter keys, not copy: GraphQL filters on their raw value.</summary>
    private static readonly HashSet<string> InvariantTextAliases = new(StringComparer.Ordinal) { "industry", "kind" };

    private readonly string _root = Path.Combine(Path.GetTempPath(), "corp-schema-" + Guid.NewGuid().ToString("N"));

    public CorporateSchemaTests() => Directory.CreateDirectory(_root);

    public void Dispose()
    {
        try { Directory.Delete(_root, recursive: true); } catch (IOException) { }
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    private static string ReadResource(Assembly assembly, string name)
    {
        using var stream = assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"'{name}' is not embedded in {assembly.GetName().Name}");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    /// <summary>Parses the embedded Corporate schema exactly as the installer does: through Yaml2Schema's parser.</summary>
    private UmbracoConfig ParseCorporate()
    {
        var path = Path.Combine(_root, "umbraco.yml");
        File.WriteAllText(path, ReadResource(CorporateAssembly, SchemaResource));
        return new YamlParser().ParseYaml(path).Umbraco;
    }

    private static UmbracoConfig ParseBase(string fileName) =>
        new DeserializerBuilder()
            .WithNamingConvention(CamelCaseNamingConvention.Instance)
            .IgnoreUnmatchedProperties()
            .Build()
            .Deserialize<UmbracoConfig>(ReadResource(BaseAssembly, $"SplatDev.Umbraco.Themes.Base.Config.{fileName}"));

    private static IEnumerable<string> PropertyAliases(YamlDocumentType type) =>
        type.Tabs.SelectMany(t => t.Properties).Select(p => p.Alias);

    private static IEnumerable<YamlProperty> Properties(YamlDocumentType type) =>
        type.Tabs.SelectMany(t => t.Properties);

    private static string ProjectDir()
    {
        var assemblyDir = Path.GetDirectoryName(typeof(CorporateSchemaTests).Assembly.Location)!;
        // bin/<Configuration>/<tfm> -> test project -> repository root
        var repoRoot = Path.GetFullPath(Path.Combine(assemblyDir, "..", "..", "..", ".."));
        return Path.Combine(repoRoot, "SplatDev.Umbraco.Themes.Corporate");
    }

    private static string Wrapper(string view) =>
        "@inherits Umbraco.Cms.Web.Common.Views.UmbracoViewPage\n"
        + "@{ Layout = \"/Views/CorpKit/_CorpLayout.cshtml\"; }\n"
        + $"@await Html.PartialAsync(\"/Views/CorpKit/Pages/{view}.cshtml\")";

    // ── Schema shape ───────────────────────────────────────────────────────────

    [Fact]
    public void Yaml_parses_and_defines_every_listed_alias()
    {
        var schema = ParseCorporate();

        schema.DocumentTypes.Select(d => d.Alias).Should().Contain(
            new[] { "corpRoot" }.Concat(PageTypes).Concat(KitTypes).Concat(ElementTypes));
        schema.DocumentTypes.Where(d => ElementTypes.Contains(d.Alias)).Should().OnlyContain(d => d.IsElement);
        schema.DocumentTypes.Where(d => !ElementTypes.Contains(d.Alias)).Should().OnlyContain(d => !d.IsElement);

        schema.DataTypes.Select(d => d.Alias).Should().Contain(BlockLists);
        schema.Templates.Select(t => t.Alias).Should().BeEquivalentTo(Templates.Keys);
        schema.Languages.Select(l => l.IsoCode).Should().BeEquivalentTo(Cultures);
        schema.DictionaryItems.Select(d => d.Key).Should().Contain(RequiredDictionaryKeys);

        var root = schema.DocumentTypes.Single(d => d.Alias == "corpRoot");
        root.Compositions.Should().BeEquivalentTo("siteRoot", "sdBrandSettings", "corpHomeContent", "corpSeo");
        root.VariesByCulture.Should().BeTrue();
        root.AllowedChildTypes.Should().BeEquivalentTo(PageTypes.Append("kitTestimonial"));
        schema.DocumentTypes.Select(d => d.Alias).Should().Contain(new[] { "corpHomeContent", "corpSeo" });
    }

    [Fact]
    public void Block_lists_hold_their_element_types()
    {
        var schema = ParseCorporate();
        var expected = new Dictionary<string, string>
        {
            ["corpServices"] = "corpServiceItem",
            ["corpStats"] = "corpStatItem",
            ["corpLogos"] = "corpLogoItem",
            ["corpTeam"] = "corpTeamMember",
        };

        foreach (var (alias, element) in expected)
        {
            var dataType = schema.DataTypes.Single(d => d.Alias == alias);
            dataType.Editor.Should().Be("Umbraco.BlockList");
            var blocks = (List<object>)dataType.Config["blocks"];
            blocks.Cast<IDictionary<object, object>>().Select(b => (string)b["contentElementTypeAlias"])
                .Should().Equal(element);
        }
    }

    [Fact]
    public void Only_corpRoot_is_allowed_at_root()
    {
        var schema = ParseCorporate();

        // YamlDocumentType.AllowAsRoot defaults to true, so every other type must say false.
        schema.DocumentTypes.Where(d => d.AllowAsRoot).Select(d => d.Alias).Should().Equal("corpRoot");
    }

    [Fact]
    public void Types_are_defined_before_a_type_that_references_them()
    {
        // DocumentTypeCreator resolves allowedChildTypes and compositions when it creates a
        // type, and silently drops any that do not exist yet.
        var schema = ParseCorporate();
        var order = schema.DocumentTypes.Select((d, i) => (d.Alias, i)).ToDictionary(x => x.Alias, x => x.i);

        foreach (var type in schema.DocumentTypes)
        {
            foreach (var referenced in type.AllowedChildTypes.Concat(type.Compositions).Where(order.ContainsKey))
            {
                order[referenced].Should().BeLessThan(order[type.Alias],
                    because: $"'{type.Alias}' references '{referenced}', which must already exist when it is created");
            }
        }
    }

    [Fact]
    public void Every_reference_resolves_to_a_known_type_or_data_type()
    {
        var schema = ParseCorporate();
        var baseUmbraco = ParseBase("umbraco.yml");
        var baseBrand = ParseBase("brand.yml");

        var docTypes = schema.DocumentTypes.Concat(baseUmbraco.DocumentTypes).Concat(baseBrand.DocumentTypes)
            .Select(d => d.Alias).ToHashSet();
        var dataTypes = schema.DataTypes.Concat(baseUmbraco.DataTypes).Concat(baseBrand.DataTypes)
            .Select(d => d.Alias).ToHashSet();
        var templates = schema.Templates.Select(t => t.Alias).ToHashSet();

        foreach (var type in schema.DocumentTypes)
        {
            type.AllowedChildTypes.Concat(type.Compositions).Where(a => !docTypes.Contains(a)).Should().BeEmpty(
                because: $"'{type.Alias}' may only reference defined types");
            Properties(type).Select(p => p.DataType).Where(a => !dataTypes.Contains(a)).Should().BeEmpty(
                because: $"every property on '{type.Alias}' needs a data type from this file or Base");
            type.AllowedTemplates.Where(a => !templates.Contains(a)).Should().BeEmpty();
            if (!string.IsNullOrEmpty(type.DefaultTemplate))
                type.AllowedTemplates.Should().Contain(type.DefaultTemplate);
        }
    }

    [Fact]
    public void Pages_use_their_own_templates()
    {
        var schema = ParseCorporate();
        var expected = new Dictionary<string, string>
        {
            ["corpRoot"] = "corpHome",
            ["corpAbout"] = "corpAbout",
            ["corpServices"] = "corpServices",
            ["corpTeam"] = "corpTeam",
            ["corpContact"] = "corpContact",
            ["corpPage"] = "corpPage",
            ["corpWorkList"] = "corpWorkList",
            ["corpInsightsList"] = "corpInsightsList",
            ["kitCaseStudy"] = "corpCaseStudy",
            ["kitArticle"] = "corpArticle",
        };

        foreach (var (type, template) in expected)
            schema.DocumentTypes.Single(d => d.Alias == type).DefaultTemplate.Should().Be(template);

        schema.DocumentTypes.Single(d => d.Alias == "corpWorkList").AllowedChildTypes.Should().Equal("kitCaseStudy");
        schema.DocumentTypes.Single(d => d.Alias == "corpInsightsList").AllowedChildTypes.Should().Equal("kitArticle");
        schema.DocumentTypes.Should().Contain(d => d.AllowedChildTypes.Contains("kitTestimonial"),
            because: "the sample testimonials need a parent to live under");
    }

    [Fact]
    public void Root_is_the_home_page()
    {
        var schema = ParseCorporate();
        var root = schema.DocumentTypes.Single(d => d.Alias == "corpRoot");

        // Like Base's siteRoot with home: the root renders /, so it needs a template.
        root.DefaultTemplate.Should().Be("corpHome");
        root.AllowedTemplates.Should().Equal("corpHome");
        schema.Templates.Should().Contain(t => t.Alias == "corpHome");
        schema.DocumentTypes.Should().NotContain(d => d.Alias == "corpHome",
            because: "the home page is the root; a separate corpHome page would live at /home/");

        // The home content is composed into the root, never created as a page of its own.
        foreach (var composition in new[] { "corpHomeContent", "corpSeo" })
        {
            var type = schema.DocumentTypes.Single(d => d.Alias == composition);
            type.AllowAsRoot.Should().BeFalse();
            type.AllowedTemplates.Should().BeEmpty();
            schema.DocumentTypes.Should().NotContain(d => d.AllowedChildTypes.Contains(composition),
                because: $"'{composition}' is a composition, not a page");
        }

        var homeContent = schema.DocumentTypes.Single(d => d.Alias == "corpHomeContent");
        PropertyAliases(homeContent).Should().Contain(new[] { "heroTitle", "services", "stats", "logos", "ctaLink" });
        homeContent.VariesByCulture.Should().BeTrue();
    }

    // ── No collisions with Base ────────────────────────────────────────────────

    [Fact]
    public void No_alias_collides_with_Base()
    {
        var schema = ParseCorporate();
        var baseUmbraco = ParseBase("umbraco.yml");
        var baseBrand = ParseBase("brand.yml");

        var baseDocTypes = baseUmbraco.DocumentTypes.Concat(baseBrand.DocumentTypes).Select(d => d.Alias).ToHashSet();
        var baseTemplates = baseUmbraco.Templates.Concat(baseBrand.Templates).Select(t => t.Alias).ToHashSet();

        // Yaml2Schema skips an alias that already exists, so a clash would silently keep Base's
        // type or view. Base types are only ever referenced (as compositions), never defined.
        schema.DocumentTypes.Select(d => d.Alias).Should().NotIntersectWith(baseDocTypes);
        schema.Templates.Select(t => t.Alias).Should().NotIntersectWith(baseTemplates);
    }

    [Fact]
    public void Shared_data_types_match_Base_by_name()
    {
        // DataTypeCreator skips by name, and the installer maps alias → name from the kit's list
        // first. A Base alias redefined under another name would create a second data type and
        // bind the kit's properties to it.
        var schema = ParseCorporate();
        var baseNames = ParseBase("umbraco.yml").DataTypes.Concat(ParseBase("brand.yml").DataTypes)
            .ToDictionary(d => d.Alias, d => d.Name);

        foreach (var dataType in schema.DataTypes.Where(d => baseNames.ContainsKey(d.Alias)))
            dataType.Name.Should().Be(baseNames[dataType.Alias]);

        schema.DataTypes.Select(d => d.Name).Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public void CorpRoot_has_no_property_alias_from_its_compositions()
    {
        var schema = ParseCorporate();
        var all = schema.DocumentTypes
            .Concat(ParseBase("umbraco.yml").DocumentTypes)
            .Concat(ParseBase("brand.yml").DocumentTypes)
            .GroupBy(d => d.Alias)
            .ToDictionary(g => g.Key, g => g.First());

        IEnumerable<string> Inherited(YamlDocumentType type) =>
            type.Compositions.Where(all.ContainsKey)
                .SelectMany(c => PropertyAliases(all[c]).Concat(Inherited(all[c])));

        var root = all["corpRoot"];
        PropertyAliases(root).Should().NotIntersectWith(Inherited(root),
            because: "Umbraco rejects a type whose property alias is also on a composition (InvalidCompositionException)");
        Inherited(root).Should().Contain(new[] { "siteName", "headerCta", "brandPrimary", "heroTitle", "metaTitle" });

        // The same rule for every other Corporate type.
        foreach (var type in schema.DocumentTypes)
        {
            PropertyAliases(type).Should().NotIntersectWith(Inherited(type), because: $"'{type.Alias}' must not redefine a composed alias");
            PropertyAliases(type).Concat(Inherited(type)).Should().OnlyHaveUniqueItems(because: $"'{type.Alias}' must not repeat an alias");
        }
    }

    [Fact]
    public void Corp_pages_carry_the_aliases_the_kit_layout_reads()
    {
        // _SdLayout reads these from the page; the navigation reads hideFromMenu and menuTitle.
        var schema = ParseCorporate();
        var all = schema.DocumentTypes.ToDictionary(d => d.Alias);
        IEnumerable<string> Everything(YamlDocumentType t) =>
            PropertyAliases(t).Concat(t.Compositions.Where(all.ContainsKey).SelectMany(c => Everything(all[c])));

        foreach (var alias in PageTypes.Concat(new[] { "corpRoot", "kitCaseStudy", "kitArticle" }))
            Everything(all[alias]).Should().Contain(new[] { "metaTitle", "metaDescription", "noIndex", "canonical", "hideFromMenu", "menuTitle" });
    }

    // ── GraphQL contract ───────────────────────────────────────────────────────

    [Fact]
    public void Kit_types_match_GraphQL_contract()
    {
        var schema = ParseCorporate();
        var types = new[] { KitContentTypes.CaseStudy, KitContentTypes.Article, KitContentTypes.Testimonial };

        foreach (var alias in types)
        {
            var type = schema.DocumentTypes.Single(d => d.Alias == alias);
            KitContentTypes.PropertiesOf(alias).Should().NotBeEmpty();
            PropertyAliases(type).Should().Contain(KitContentTypes.PropertiesOf(alias),
                because: $"KitMapper reads these aliases from '{alias}'");
        }

        var caseStudy = Properties(schema.DocumentTypes.Single(d => d.Alias == KitContentTypes.CaseStudy)).ToDictionary(p => p.Alias);
        caseStudy[KitContentTypes.Props.Industry].DataType.Should().Be("textStringShort", because: "KitMapper reads industry as a string");
        caseStudy[KitContentTypes.Props.Body].DataType.Should().Be("richTextEditor");

        var article = Properties(schema.DocumentTypes.Single(d => d.Alias == KitContentTypes.Article)).ToDictionary(p => p.Alias);
        article[KitContentTypes.Props.PublishDate].DataType.Should().Be("corpDate");
        article.Should().ContainKey(KitContentTypes.Props.Body);
        schema.DataTypes.Single(d => d.Alias == "corpDate").Editor.Should().Be("Umbraco.DateTime",
            because: "KitMapper reads publishDate as a DateTime");

        var testimonial = Properties(schema.DocumentTypes.Single(d => d.Alias == KitContentTypes.Testimonial)).ToDictionary(p => p.Alias);
        testimonial[KitContentTypes.Props.Kind].DataType.Should().Be("textStringShort", because: "KitMapper reads kind as a string");
    }

    // ── Culture variation ──────────────────────────────────────────────────────

    [Fact]
    public void Types_vary_by_culture_and_only_text_varies()
    {
        var schema = ParseCorporate();

        foreach (var type in schema.DocumentTypes)
        {
            if (type.IsElement)
            {
                // Elements are translated through the block-list property that holds them.
                type.VariesByCulture.Should().NotBe(true, because: $"element '{type.Alias}' lives inside a varying block list");
                Properties(type).Should().OnlyContain(p => p.VariesByCulture != true);
                continue;
            }

            type.VariesByCulture.Should().BeTrue(because: $"'{type.Alias}' holds translatable content");

            foreach (var p in Properties(type))
            {
                var shouldVary = !InvariantTextAliases.Contains(p.Alias)
                    && !InvariantDataTypes.Contains(p.DataType)
                    && (TextDataTypes.Contains(p.DataType) || p.DataType is "urlPicker" or "multiUrlPicker" || p.DataType.StartsWith("corp", StringComparison.Ordinal));
                (p.VariesByCulture == true).Should().Be(shouldVary,
                    because: $"'{type.Alias}.{p.Alias}' ({p.DataType}) should {(shouldVary ? "" : "not ")}vary by culture");
            }
        }
    }

    // ── Templates ──────────────────────────────────────────────────────────────

    [Fact]
    public void Every_template_is_the_one_line_wrapper()
    {
        var schema = ParseCorporate();

        foreach (var template in schema.Templates)
        {
            Templates.Should().ContainKey(template.Alias);
            (template.RazorContent ?? string.Empty).Replace("\r\n", "\n").TrimEnd()
                .Should().Be(Wrapper(Templates[template.Alias]), because: $"template '{template.Alias}' wraps one compiled view");
        }
    }

    [Fact]
    public void Every_template_is_the_one_line_wrapper_for_an_existing_view()
    {
        var schema = ParseCorporate();

        foreach (var template in schema.Templates)
        {
            (template.RazorContent ?? string.Empty).Replace("\r\n", "\n").TrimEnd()
                .Should().Be(Wrapper(Templates[template.Alias]));
            File.Exists(Path.Combine(ProjectDir(), "Views", "CorpKit", "Pages", Templates[template.Alias] + ".cshtml"))
                .Should().BeTrue(because: $"template '{template.Alias}' renders Views/CorpKit/Pages/{Templates[template.Alias]}.cshtml");
        }
    }

    // ── Languages and dictionary ───────────────────────────────────────────────

    [Fact]
    public void Languages_are_en_es_pt_with_explicit_culture_names()
    {
        var schema = ParseCorporate();

        schema.Languages.Should().HaveCount(3);
        schema.Languages.Single(l => l.IsDefault).IsoCode.Should().Be("en-US");
        // Set explicitly: under invariant globalization the CultureInfo fallback may throw.
        schema.Languages.Single(l => l.IsoCode == "en-US").CultureName.Should().Be("English (United States)");
        schema.Languages.Single(l => l.IsoCode == "es-ES").CultureName.Should().Be("Español (España)");
        schema.Languages.Single(l => l.IsoCode == "pt-BR").CultureName.Should().Be("Português (Brasil)");
    }

    [Fact]
    public void Every_dictionary_item_has_en_es_pt()
    {
        var schema = ParseCorporate();

        schema.DictionaryItems.Should().NotBeEmpty();
        schema.DictionaryItems.Select(d => d.Key).Should().OnlyHaveUniqueItems();
        foreach (var item in schema.DictionaryItems)
        {
            item.Key.Should().StartWith("Corp.");
            item.Translations.Keys.Should().BeEquivalentTo(Cultures, because: $"'{item.Key}' ships in all three languages");
            item.Translations.Values.Should().OnlyContain(v => !string.IsNullOrWhiteSpace(v), because: $"'{item.Key}' has an empty translation");
        }
    }

    // ── Typed config ───────────────────────────────────────────────────────────

    [Fact]
    public void Plain_false_in_config_is_bool()
    {
        // Through CoerceConfigScalar directly, on the YAML node...
        var stream = new YamlStream();
        stream.Load(new StringReader(ReadResource(CorporateAssembly, SchemaResource)));
        var root = (YamlMappingNode)stream.Documents[0].RootNode;
        var imagePicker = ((YamlSequenceNode)root.Children[new YamlScalarNode("dataTypes")]).Children
            .Cast<YamlMappingNode>()
            .Single(d => ((YamlScalarNode)d.Children[new YamlScalarNode("alias")]).Value == "imagePicker");
        var multipleNode = ((YamlMappingNode)imagePicker.Children[new YamlScalarNode("config")]).Children[new YamlScalarNode("multiple")];

        var coerce = typeof(DataTypeCreator).GetMethod("CoerceConfigScalar", BindingFlags.NonPublic | BindingFlags.Static)!;
        coerce.Invoke(null, new object?[] { multipleNode }).Should().BeOfType<bool>().Which.Should().BeFalse();

        // ...and as the installer sees it, through the parser.
        ParseCorporate().DataTypes.Single(d => d.Alias == "imagePicker").Config["multiple"]
            .Should().BeOfType<bool>().Which.Should().BeFalse();
    }

    // ── Composer ───────────────────────────────────────────────────────────────

    [Fact]
    public void Composer_runs_after_Base()
    {
        typeof(CorporateThemeComposer).Should().Implement<IComposer>();
        typeof(CorporateThemeComposer).GetCustomAttributes<ComposeAfterAttribute>()
            .Select(a => a.RequiredType).Should().Contain(typeof(BaseThemeComposer),
                because: "corpRoot composes Base's siteRoot and sdBrandSettings, which Base's handler creates");
    }

    [Fact]
    public void Install_options_name_the_kit_and_its_schema()
    {
        var options = CorporateKit.CreateOptions(new ConfigurationBuilder().Build());

        options.KitName.Should().Be("corporate");
        options.SchemaVersion.Should().Be("2.0.0");
        options.ResourceAssembly.Should().BeSameAs(CorporateAssembly);
        options.SchemaResource.Should().Be(SchemaResource);
        CorporateAssembly.GetManifestResourceNames().Should().Contain(options.SchemaResource);
        options.SampleContentResource.Should().Be("SplatDev.Umbraco.Themes.Corporate.Config.sample-content.yml");
        CorporateAssembly.GetManifestResourceNames().Should().Contain(options.SampleContentResource);
        options.InstallSampleContent.Should().BeFalse(because: "sample content is off unless configured");
    }

    [Theory]
    [InlineData("true", true)]
    [InlineData("false", false)]
    [InlineData("True", true)]
    [InlineData("yes", false)]
    [InlineData("1", false)]
    [InlineData("", false)]
    public void Sample_content_setting_is_read_from_configuration(string value, bool expected)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["SplatDev:Themes:Corporate:SampleContent"] = value })
            .Build();

        CorporateKit.CreateOptions(config).InstallSampleContent.Should().Be(expected);
    }

    private (CorporateKitStartupHandler Handler, Mock<IKitSchemaSteps> Steps) CreateHandler(RuntimeLevel level)
    {
        var steps = new Mock<IKitSchemaSteps>();
        steps.Setup(s => s.GetSiteLanguageIsoCodes()).Returns(new[] { "en-US" });
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.ContentRootPath).Returns(_root);
        var installer = new KitInstaller(new YamlParser(), steps.Object, env.Object, NullLogger<KitInstaller>.Instance);
        var runtime = new Mock<IRuntimeState>();
        runtime.SetupGet(r => r.Level).Returns(level);
        var handler = new CorporateKitStartupHandler(
            installer, runtime.Object, new ConfigurationBuilder().Build(), Mock.Of<ICorporateSampleDomains>(),
            env.Object, NullLogger<CorporateKitStartupHandler>.Instance);
        return (handler, steps);
    }

    [Fact]
    public async Task Handler_installs_the_kit_when_running()
    {
        var (handler, steps) = CreateHandler(RuntimeLevel.Run);
        List<string>? docTypes = null;
        steps.Setup(s => s.CreateDocumentTypes(It.IsAny<List<YamlDocumentType>>(), It.IsAny<List<YamlDataType>>()))
            .Callback<List<YamlDocumentType>, List<YamlDataType>>((d, _) => docTypes = d.Select(x => x.Alias).ToList());

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        docTypes.Should().Contain("corpRoot");
        var themes = Path.Combine(_root, "config", "themes");
        File.ReadAllText(Path.Combine(themes, "kit.lock")).Trim().Should().Be("corporate");
        File.Exists(Path.Combine(themes, "corporate", "kit-2.0.0.done")).Should().BeTrue();
        steps.Verify(s => s.CreateContent(It.IsAny<List<YamlContent>>()), Times.Never);
    }

    [Theory]
    [InlineData(RuntimeLevel.Install)]
    [InlineData(RuntimeLevel.Upgrade)]
    [InlineData(RuntimeLevel.Boot)]
    public async Task Handler_does_nothing_unless_running(RuntimeLevel level)
    {
        var (handler, steps) = CreateHandler(level);

        await handler.HandleAsync(new UmbracoApplicationStartedNotification(false), CancellationToken.None);

        steps.Invocations.Should().BeEmpty();
        Directory.Exists(Path.Combine(_root, "config", "themes")).Should().BeFalse();
    }
}
