using System.Collections;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Base.Kits;
using SplatDev.Umbraco.Themes.Corporate.Composers;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

/// <summary>
/// The Corporate kit's optional sample content (Config/sample-content.yml): one corpRoot home page
/// with its pages, case studies, articles and testimonials, in en-US, es-ES and pt-BR, with
/// placeholder facts only.
/// </summary>
public sealed class CorporateSampleContentTests : IDisposable
{
    private static readonly Assembly CorporateAssembly = typeof(CorporateThemeComposer).Assembly;
    private static readonly Assembly BaseAssembly = typeof(KitInstaller).Assembly;
    private const string SchemaResource = "SplatDev.Umbraco.Themes.Corporate.Config.umbraco.yml";
    private const string ContentResource = "SplatDev.Umbraco.Themes.Corporate.Config.sample-content.yml";

    private static readonly string[] Cultures = { "en-US", "es-ES", "pt-BR" };

    /// <summary>Text data types: every value of one must be a plain string.</summary>
    private static readonly HashSet<string> TextDataTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "textString", "textStringShort", "textArea", "richTextEditor",
    };

    /// <summary>The only aliases allowed digits outside [...]: dates.</summary>
    private static readonly HashSet<string> DateAliases = new(StringComparer.Ordinal) { "publishDate" };

    private static readonly Regex Placeholder = new(@"\[[^\]]*\]", RegexOptions.Compiled);
    private static readonly Regex Tag = new(@"<[^>]*>", RegexOptions.Compiled);

    private readonly string _root = Path.Combine(Path.GetTempPath(), "corp-content-" + Guid.NewGuid().ToString("N"));

    public CorporateSampleContentTests() => Directory.CreateDirectory(_root);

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

    /// <summary>Parses an embedded Corporate resource as the installer does: through Yaml2Schema's parser.</summary>
    private UmbracoConfig Parse(string resource, string fileName)
    {
        var path = Path.Combine(_root, fileName);
        File.WriteAllText(path, ReadResource(CorporateAssembly, resource));
        return new YamlParser().ParseYaml(path).Umbraco;
    }

    private UmbracoConfig ParseContent() => Parse(ContentResource, "sample-content.yml");

    private static UmbracoConfig ParseBase(string fileName) =>
        new DeserializerBuilder()
            .WithNamingConvention(CamelCaseNamingConvention.Instance)
            .IgnoreUnmatchedProperties()
            .Build()
            .Deserialize<UmbracoConfig>(ReadResource(BaseAssembly, $"SplatDev.Umbraco.Themes.Base.Config.{fileName}"));

    /// <summary>Every document type the sample content can use: Corporate's and Base's.</summary>
    private sealed record Schema(
        Dictionary<string, YamlDocumentType> Types,
        Dictionary<string, YamlDataType> DataTypes)
    {
        /// <summary>A type's properties, its compositions' included, with whether each varies by culture.</summary>
        public Dictionary<string, (YamlProperty Property, bool Varies)> PropertiesOf(string alias)
        {
            var result = new Dictionary<string, (YamlProperty, bool)>(StringComparer.Ordinal);
            Collect(alias, result, new HashSet<string>());
            return result;
        }

        private void Collect(string alias, Dictionary<string, (YamlProperty, bool)> into, HashSet<string> seen)
        {
            if (!seen.Add(alias) || !Types.TryGetValue(alias, out var type))
                return;

            var typeVaries = type.VariesByCulture == true;
            foreach (var property in type.Tabs.SelectMany(t => t.Properties))
                into.TryAdd(property.Alias, (property, typeVaries && property.VariesByCulture == true));

            foreach (var composition in type.Compositions)
                Collect(composition, into, seen);
        }

        /// <summary>The element type a block list data type holds, or null when it is not a block list.</summary>
        public string? ElementTypeOf(string dataTypeAlias)
        {
            if (!DataTypes.TryGetValue(dataTypeAlias, out var dataType) || dataType.Editor != "Umbraco.BlockList")
                return null;
            var blocks = (IList)dataType.Config["blocks"];
            return blocks.Cast<IDictionary>().Select(b => b["contentElementTypeAlias"]?.ToString()).Single();
        }
    }

    private Schema LoadSchema()
    {
        var corporate = Parse(SchemaResource, "umbraco.yml");
        var baseUmbraco = ParseBase("umbraco.yml");
        var baseBrand = ParseBase("brand.yml");

        // Corporate first: an alias it defines wins over Base's.
        var types = new Dictionary<string, YamlDocumentType>(StringComparer.Ordinal);
        foreach (var type in corporate.DocumentTypes.Concat(baseUmbraco.DocumentTypes).Concat(baseBrand.DocumentTypes))
            types.TryAdd(type.Alias, type);

        var dataTypes = new Dictionary<string, YamlDataType>(StringComparer.Ordinal);
        foreach (var dataType in corporate.DataTypes.Concat(baseUmbraco.DataTypes).Concat(baseBrand.DataTypes))
            dataTypes.TryAdd(dataType.Alias, dataType);

        return new Schema(types, dataTypes);
    }

    /// <summary>Every node with its parent (null at root), depth first.</summary>
    private static IEnumerable<(YamlContent Node, YamlContent? Parent)> Walk(IEnumerable<YamlContent> nodes, YamlContent? parent = null)
    {
        foreach (var node in nodes)
        {
            yield return (node, parent);
            foreach (var child in Walk(node.Children ?? new List<YamlContent>(), node))
                yield return child;
        }
    }

    /// <summary>Every (alias, value) a node sets: top level and each culture's, with the culture (null for invariant).</summary>
    private static IEnumerable<(string? Culture, string Alias, object Value)> Values(YamlContent node)
    {
        foreach (var (alias, value) in node.Values)
            yield return (null, alias, value);
        foreach (var (culture, entry) in node.Cultures)
            foreach (var (alias, value) in entry.Properties ?? new Dictionary<string, object>())
                yield return (culture, alias, value);
    }

    private static IEnumerable<IDictionary> BlockItems(object value) =>
        value is IList list ? list.OfType<IDictionary>() : Enumerable.Empty<IDictionary>();

    private static string? BlockType(IDictionary block) => block.Contains("$type") ? block["$type"]?.ToString() : null;

    /// <summary>Every scalar string inside a value, however deeply nested, with the key it sits under.</summary>
    private static IEnumerable<(string Key, string Text)> Strings(string key, object? value)
    {
        switch (value)
        {
            case string text:
                yield return (key, text);
                break;
            case IDictionary map:
                foreach (DictionaryEntry entry in map)
                    foreach (var inner in Strings(entry.Key?.ToString() ?? key, entry.Value))
                        yield return inner;
                break;
            case IList list:
                foreach (var item in list)
                    foreach (var inner in Strings(key, item))
                        yield return inner;
                break;
        }
    }

    // ── Resource, composer and tree ────────────────────────────────────────────

    [Fact]
    public void Off_by_default()
    {
        var options = CorporateKit.CreateOptions(new ConfigurationBuilder().Build());

        options.InstallSampleContent.Should().BeFalse(because: "sample content is installed only when configured");
        CorporateKit.InstallSampleContent(new ConfigurationBuilder().Build()).Should().BeFalse();
        options.SampleContentResource.Should().Be(ContentResource);
        options.SampleRootTypeAlias.Should().Be("corpRoot", because: "a site that already has a Corporate home gets no second sample tree");
        CorporateAssembly.GetManifestResourceNames().Should().Contain(ContentResource);
    }

    [Fact]
    public void Sample_content_parses_with_Yaml2Schema()
    {
        var config = ParseContent();

        config.Content.Should().NotBeEmpty();
        config.DocumentTypes.Should().BeEmpty(because: "the sample content file carries content only; the schema is umbraco.yml");
        config.DataTypes.Should().BeEmpty();
    }

    [Fact]
    public void Tree_is_one_corpRoot_with_its_pages_and_items()
    {
        var content = ParseContent().Content;

        content.Should().ContainSingle();
        var root = content[0];
        root.Type.Should().Be("corpRoot");

        root.Children.Select(c => c.Type).Should().BeEquivalentTo(new[]
        {
            "corpAbout", "corpServices", "corpTeam", "corpContact", "corpPage",
            "corpWorkList", "corpInsightsList", "kitTestimonial", "kitTestimonial",
        });

        var work = root.Children.Single(c => c.Type == "corpWorkList").Children;
        work.Should().HaveCount(3).And.OnlyContain(c => c.Type == "kitCaseStudy");
        work.Select(c => c.Values["industry"]).Should().BeEquivalentTo(new object[] { "Retail", "Health", "Finance" });

        var insights = root.Children.Single(c => c.Type == "corpInsightsList").Children;
        insights.Should().HaveCount(3).And.OnlyContain(c => c.Type == "kitArticle");
        insights.Should().OnlyContain(a => a.Values.ContainsKey("publishDate"));

        root.Children.Single(c => c.Type == "corpPage").Cultures["en-US"].Name.Should().Be("Privacy");
    }

    [Fact]
    public void Every_documentType_is_allowed_under_its_parent()
    {
        var schema = LoadSchema();

        foreach (var (node, parent) in Walk(ParseContent().Content))
        {
            schema.Types.Should().ContainKey(node.Type);
            if (parent == null)
            {
                schema.Types[node.Type].AllowAsRoot.Should().BeTrue(because: $"'{node.Type}' is created at root");
            }
            else
            {
                schema.Types[parent.Type].AllowedChildTypes.Should().Contain(node.Type,
                    because: $"'{node.Type}' is created under a '{parent.Type}'");
            }
        }
    }

    [Fact]
    public void Types_and_aliases_exist_in_schema()
    {
        var schema = LoadSchema();

        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            schema.Types.Should().ContainKey(node.Type);
            schema.Types[node.Type].IsElement.Should().BeFalse(because: "element types only appear inside block lists");
            var properties = schema.PropertiesOf(node.Type);

            foreach (var (culture, alias, value) in Values(node))
            {
                properties.Should().ContainKey(alias, because: $"'{node.Type}' must define '{alias}' ({culture ?? "invariant"})");

                var element = schema.ElementTypeOf(properties[alias].Property.DataType);
                if (element == null)
                    continue;

                var items = BlockItems(value).ToList();
                items.Should().NotBeEmpty(because: $"'{alias}' is a block list: a list of $type mappings");
                var elementProperties = schema.PropertiesOf(element);
                foreach (var item in items)
                {
                    BlockType(item).Should().Be(element, because: $"'{alias}' holds {element} blocks");
                    foreach (var key in item.Keys.Cast<object>().Select(k => k.ToString()!).Where(k => k != "$type"))
                        elementProperties.Should().ContainKey(key, because: $"'{element}' must define '{key}'");
                }
            }
        }
    }

    // ── Cultures ───────────────────────────────────────────────────────────────

    [Fact]
    public void Every_node_has_en_es_pt_names_and_values()
    {
        var schema = LoadSchema();

        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            var label = node.Cultures.TryGetValue("en-US", out var en) ? en.Name : node.Alias;
            node.Published.Should().BeTrue(because: $"'{label}' is published");

            // en-US first: ContentCreator names a node after its first culture when it has no top-level name.
            node.Cultures.Keys.Should().Equal(Cultures, because: $"'{label}' is written in every language");
            foreach (var culture in Cultures)
            {
                node.Cultures[culture].Name.Should().NotBeNullOrWhiteSpace(because: $"'{label}' needs a {culture} name");
                node.Cultures[culture].IsPublished.Should().BeTrue(because: $"'{label}' publishes {culture}");
            }

            var properties = schema.PropertiesOf(node.Type);

            // Invariant values at the top level, varying ones per culture: ContentCreator skips a mismatch with a warning.
            foreach (var alias in node.Values.Keys.Where(properties.ContainsKey))
                properties[alias].Varies.Should().BeFalse(because: $"'{label}'.{alias} is set at the top level, so it must be invariant");

            foreach (var culture in Cultures)
            {
                foreach (var alias in node.Cultures[culture].Properties.Keys.Where(properties.ContainsKey))
                    properties[alias].Varies.Should().BeTrue(because: $"'{label}'.{alias} is set per culture, so it must vary");
            }

            // A value in one culture is in all three, and a block list has the same blocks in each.
            var english = node.Cultures["en-US"].Properties;
            foreach (var culture in Cultures.Skip(1))
            {
                var other = node.Cultures[culture].Properties;
                other.Keys.Should().BeEquivalentTo(english.Keys, because: $"'{label}' sets the same values in {culture} as in en-US");

                foreach (var (alias, value) in english.Where(kv => other.ContainsKey(kv.Key)))
                {
                    var englishBlocks = BlockItems(value).Select(BlockType).ToList();
                    BlockItems(other[alias]).Select(BlockType).Should().Equal(englishBlocks,
                        because: $"'{label}'.{alias} has the same blocks in {culture}");
                }
            }
        }
    }

    [Fact]
    public void Text_values_are_strings()
    {
        // An unquoted value starting with '[' is a YAML list, not the text "[Client A]".
        var schema = LoadSchema();

        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            var properties = schema.PropertiesOf(node.Type);
            foreach (var (culture, alias, value) in Values(node).Where(v => properties.ContainsKey(v.Alias)))
            {
                if (TextDataTypes.Contains(properties[alias].Property.DataType))
                    value.Should().BeOfType<string>(because: $"'{node.Type}'.{alias} ({culture ?? "invariant"}) is text");

                var element = schema.ElementTypeOf(properties[alias].Property.DataType);
                if (element == null)
                    continue;
                var elementProperties = schema.PropertiesOf(element);
                foreach (var item in BlockItems(value))
                {
                    foreach (DictionaryEntry entry in item)
                    {
                        var key = entry.Key.ToString()!;
                        if (elementProperties.TryGetValue(key, out var p) && TextDataTypes.Contains(p.Property.DataType))
                            entry.Value.Should().BeOfType<string>(because: $"{element}.{key} is text");
                    }
                }
            }
        }
    }

    // ── Facts ──────────────────────────────────────────────────────────────────

    [Fact]
    public void Only_placeholder_facts()
    {
        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            var texts = node.Cultures.Select(c => ("name", c.Value.Name ?? string.Empty))
                .Concat(Values(node).Where(v => !DateAliases.Contains(v.Alias)).SelectMany(v => Strings(v.Alias, v.Value)));

            foreach (var (key, text) in texts)
            {
                if (DateAliases.Contains(key))
                    continue;
                var outside = Placeholder.Replace(Tag.Replace(text, " "), " ");
                outside.Any(char.IsDigit).Should().BeFalse(
                    because: $"facts are placeholders: '{key}' = \"{text}\" may only carry digits inside [...]");
            }
        }
    }

    [Fact]
    public void Dates_are_iso_dates()
    {
        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            foreach (var (_, alias, value) in Values(node).Where(v => DateAliases.Contains(v.Alias)))
                DateTime.TryParseExact(value?.ToString(), "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.None, out _).Should().BeTrue(because: $"{alias} is a date");
        }
    }

    [Fact]
    public void Links_point_at_sample_pages_by_alias_not_at_fixed_paths()
    {
        // A fixed /contacto/ answered 404 once the culture domains put the Spanish pages under
        // /es/. A content: link is stored as a document link and gets the right URL per language.
        var nodes = Walk(ParseContent().Content).Select(n => n.Node).ToList();
        var aliases = nodes.Select(n => n.Alias).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var schema = LoadSchema();
        var links = 0;

        foreach (var node in nodes)
        {
            var properties = schema.PropertiesOf(node.Type);
            foreach (var (culture, alias, value) in Values(node))
            {
                if (!properties.TryGetValue(alias, out var property)
                    || !schema.DataTypes.TryGetValue(property.Property.DataType, out var dataType)
                    || dataType.Editor != "Umbraco.MultiUrlPicker")
                    continue;

                var link = value.Should().BeAssignableTo<IDictionary>($"{node.Alias}.{alias} ({culture}) is a link").Subject;
                link.Contains("url").Should().BeFalse(because: $"{node.Alias}.{alias} ({culture}) must not be a fixed path");
                aliases.Should().Contain(link["content"]?.ToString(),
                    because: $"{node.Alias}.{alias} ({culture}) must name a page in the sample");
                links++;
            }
        }

        links.Should().Be(18, because: "the hero, secondary and call-to-action links in three languages");
    }

    [Fact]
    public void Names_are_unique_among_siblings()
    {
        // Umbraco numbers a duplicate sibling name ("Name (1)"), which would add a digit at runtime.
        foreach (var (node, _) in Walk(ParseContent().Content))
        {
            foreach (var culture in Cultures)
            {
                node.Children.Select(c => c.Cultures.TryGetValue(culture, out var x) ? x.Name : null)
                    .Should().OnlyHaveUniqueItems(because: $"siblings need distinct {culture} names");
            }
        }
    }
}
