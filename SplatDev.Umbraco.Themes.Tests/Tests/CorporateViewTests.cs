using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Razor.Hosting;
using Moq;
using Match = System.Text.RegularExpressions.Match;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Themes.Corporate.Composers;
using SplatDev.Umbraco.Themes.Corporate.Rendering;
using Umbraco.Cms.Core.Dictionary;

namespace SplatDev.Umbraco.Themes.Tests.Tests;

/// <summary>
/// The Corporate Razor shell: <c>Views/CorpKit/_CorpLayout.cshtml</c> and the ten page views the
/// <c>corp*</c> templates wrap. The views are asserted on their source and on the compiled items
/// in the Corporate assembly, as <see cref="KitLayoutTests"/> does for Base's layout.
/// </summary>
public sealed class CorporateViewTests : IDisposable
{
    private static readonly Assembly CorporateAssembly = typeof(CorporateThemeComposer).Assembly;

    private static readonly string[] Pages =
    {
        "Home", "About", "Services", "Team", "Contact", "Page", "WorkList", "CaseStudy", "InsightsList", "Article",
    };

    private const string LayoutPath = "/Views/CorpKit/_CorpLayout.cshtml";

    /// <summary>
    /// The elements a view may write: the Task 4 <c>corp-*</c> sections, Base's <c>sd-*</c>
    /// components, and the plain elements that carry editor content in their slots. No
    /// <c>main</c>, <c>section</c> or other wrapper: the layout owns <c>&lt;main&gt;</c>.
    /// </summary>
    private static readonly HashSet<string> AllowedTags = new(StringComparer.Ordinal)
    {
        "corp-hero", "corp-card", "corp-stats", "corp-quote", "corp-cta", "corp-work", "corp-insights",
        "sd-section", "sd-consent-banner",
        "h1", "h2", "h3", "p", "a", "img", "span", "strong", "time", "div", "address",
        // _CorpLayout's head section.
        "link", "script",
    };

    private readonly string _tmp = Path.Combine(Path.GetTempPath(), "corp-views-" + Guid.NewGuid().ToString("N"));

    public CorporateViewTests() => Directory.CreateDirectory(_tmp);

    public void Dispose()
    {
        try { Directory.Delete(_tmp, recursive: true); } catch (IOException) { }
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    private static string ViewsDir()
    {
        var assemblyDir = Path.GetDirectoryName(typeof(CorporateViewTests).Assembly.Location)!;
        var repoRoot = Path.GetFullPath(Path.Combine(assemblyDir, "..", "..", "..", ".."));
        return Path.Combine(repoRoot, "SplatDev.Umbraco.Themes.Corporate", "Views", "CorpKit");
    }

    private static string Read(string relative) => File.ReadAllText(Path.Combine(ViewsDir(), relative));

    private static string Page(string name) => Read(Path.Combine("Pages", name + ".cshtml"));

    private static string Layout() => Read("_CorpLayout.cshtml");

    /// <summary>Every view under Views/CorpKit: the layout, the ten pages and their shared partials.</summary>
    private static IEnumerable<(string Name, string Source)> AllViews() =>
        Directory.EnumerateFiles(ViewsDir(), "*.cshtml", SearchOption.AllDirectories)
            .Where(f => Path.GetFileName(f) != "_ViewImports.cshtml")
            .Select(f => (Path.GetRelativePath(ViewsDir(), f), File.ReadAllText(f)));

    /// <summary>Every view that renders page content: all of them except the layout.</summary>
    private static IEnumerable<(string Name, string Source)> ContentViews() =>
        AllViews().Where(v => v.Name != "_CorpLayout.cshtml");

    /// <summary>English text of every Corp.* dictionary item, read through Yaml2Schema's parser.</summary>
    private Dictionary<string, string> EnglishDictionary()
    {
        using var stream = CorporateAssembly.GetManifestResourceStream(CorporateKit.SchemaResource)!;
        using var reader = new StreamReader(stream);
        var path = Path.Combine(_tmp, "umbraco.yml");
        File.WriteAllText(path, reader.ReadToEnd());
        return new YamlParser().ParseYaml(path).Umbraco.DictionaryItems
            .ToDictionary(d => d.Key, d => d.Translations["en-US"]);
    }

    /// <summary>Removes Razor comments and explicit <c>@{ … }</c> code blocks, which hold C#, not markup.</summary>
    private static string Markup(string source)
    {
        var text = Regex.Replace(source, @"@\*.*?\*@", string.Empty, RegexOptions.Singleline);
        var sb = new System.Text.StringBuilder();
        for (var i = 0; i < text.Length; i++)
        {
            if (text[i] == '@' && i + 1 < text.Length && text[i + 1] == '{')
            {
                var depth = 0;
                var j = i + 1;
                for (; j < text.Length; j++)
                {
                    if (text[j] == '{') depth++;
                    else if (text[j] == '}' && --depth == 0) break;
                }

                i = j;
                continue;
            }

            sb.Append(text[i]);
        }

        return sb.ToString();
    }

    /// <summary>Strips a Razor expression run (<c>@x.y(…)</c>, <c>@(…)</c>, control lines) from a text node.</summary>
    private static string WithoutRazor(string text)
    {
        // @( ... ) and @Name.Member(...)[...] chains, with one level of nested parentheses.
        const string Parens = @"\((?:[^()]|\([^()]*\))*\)";
        text = Regex.Replace(text, @"@" + Parens, string.Empty);
        text = Regex.Replace(text, @"@(?:if|else if|foreach|for|while|switch)\s*" + Parens, string.Empty);
        text = Regex.Replace(text, @"@section\s+[A-Za-z]+", string.Empty);
        text = Regex.Replace(text, @"@await\s+", "@");
        text = Regex.Replace(text, @"@[A-Za-z_][A-Za-z0-9_]*(?:(?:\?|!)?\.[A-Za-z_][A-Za-z0-9_]*|" + Parens + @"|\[[^\]]*\])*", string.Empty);
        text = Regex.Replace(text, @"\belse\b", string.Empty);
        return text.Replace("{", string.Empty).Replace("}", string.Empty);
    }

    // ── Compilation ────────────────────────────────────────────────────────────

    [Fact]
    public void Every_page_view_compiles_into_the_assembly()
    {
        var ids = CorporateAssembly.GetCustomAttributes<RazorCompiledItemAttribute>().Select(a => a.Identifier).ToArray();

        ids.Should().Contain(LayoutPath);
        foreach (var page in Pages)
        {
            ids.Should().Contain($"/Views/CorpKit/Pages/{page}.cshtml");
        }

        ids.Should().OnlyContain(id => id.StartsWith("/Views/CorpKit/"), because: "only the CorpKit views are compiled");
    }

    // ── Layout ─────────────────────────────────────────────────────────────────

    [Fact]
    public void Layout_chains_to_SdLayout_and_defines_head_and_consent()
    {
        var src = Layout();

        src.Should().Contain("Layout = \"/Views/SdKit/_SdLayout.cshtml\";");
        src.Should().Contain("@section head");
        src.Should().Contain("<link rel=\"stylesheet\" href=\"/App_Plugins/ThemesCorporate/dist/corporate.css\"");
        src.Should().Contain("<script type=\"module\" src=\"/App_Plugins/ThemesCorporate/dist/corporate.js\"></script>");
        src.Should().Contain("@section consent");
        src.Should().Contain("@RenderBody()");

        // The banner is localised through Corp.Consent.*: its message and all three labels.
        var consent = src[src.IndexOf("@section consent", StringComparison.Ordinal)..];
        consent.Should().Contain("<sd-consent-banner");
        foreach (var key in new[] { "Corp.Consent.Message", "Corp.Consent.Accept", "Corp.Consent.Reject", "Corp.Consent.Label" })
        {
            consent.Should().Contain($"T(\"{key}\"");
        }

        consent.Should().Contain("accept-label=\"@").And.Contain("reject-label=\"@").And.Contain("banner-label=\"@");

        // Base's default navigation and footer are used, not replaced.
        src.Should().NotContain("@section header").And.NotContain("@section footer");
    }

    [Fact]
    public void Layout_assets_are_embedded_and_served()
    {
        var provider = EmbeddedAssets.CreateFileProvider();
        provider.Should().NotBeNull();

        var paths = Regex.Matches(Layout(), @"/App_Plugins/ThemesCorporate/dist/[A-Za-z0-9_\-./]+").Select(m => m.Value).ToArray();
        paths.Should().BeEquivalentTo("/App_Plugins/ThemesCorporate/dist/corporate.css", "/App_Plugins/ThemesCorporate/dist/corporate.js");
        foreach (var path in paths)
        {
            provider!.GetFileInfo(path).Exists.Should().BeTrue(because: $"{path} must be embedded and served");
        }
    }

    [Fact]
    public void Page_views_are_partials_without_sections_or_main()
    {
        foreach (var (page, src) in ContentViews())
        {
            src.Should().Contain("@inherits UmbracoViewPage", because: $"{page} reads the current page as its model");
            src.Should().NotContain("@section", because: "a partial cannot define layout sections");
            src.Should().NotContain("Layout =", because: "the template sets the layout");
            src.Should().NotContain("<main", because: "_SdLayout already wraps the body in <main>");
        }
    }

    // ── Text ───────────────────────────────────────────────────────────────────

    [Fact]
    public void Views_contain_no_hard_coded_UI_strings()
    {
        foreach (var (name, src) in AllViews())
        {
            var markup = Markup(src);

            // Text between tags is whitespace or Razor only.
            foreach (Match text in Regex.Matches(markup, @">([^<>]*)<"))
            {
                WithoutRazor(text.Groups[1].Value).Trim().Should().BeEmpty(
                    because: $"{name} must not write literal text between tags: '{text.Groups[1].Value.Trim()}'");
            }

            // Only the allowed elements.
            foreach (Match tag in Regex.Matches(markup, @"<\s*([A-Za-z][A-Za-z0-9-]*)"))
            {
                AllowedTags.Should().Contain(tag.Groups[1].Value, because: $"{name} may only write kit elements and slot content");
            }

            // Labels in attributes come from Razor too.
            foreach (Match attr in Regex.Matches(markup, @"\s(alt|title|aria-label|placeholder|[a-z]+-label)=""([^""]*)"""))
            {
                var value = attr.Groups[2].Value;
                (value.Length == 0 || value.StartsWith('@')).Should().BeTrue(
                    because: $"{name}: {attr.Groups[1].Value}=\"{value}\" is a hard-coded label");
            }
        }
    }

    [Fact]
    public void Every_T_key_is_a_dictionary_item_with_its_English_text_as_fallback()
    {
        var english = EnglishDictionary();
        var calls = 0;

        foreach (var (name, src) in AllViews())
        {
            var all = Regex.Matches(src, @"\.T\(").Count;
            var literal = Regex.Matches(src, @"\.T\(""([^""]+)"",\s*""((?:[^""\\]|\\.)*)""\)");
            literal.Count.Should().Be(all, because: $"every T(...) in {name} takes a literal key and a literal fallback");

            foreach (Match m in literal)
            {
                var key = m.Groups[1].Value;
                english.Should().ContainKey(key, because: $"{name} reads '{key}'");
                m.Groups[2].Value.Should().Be(english[key], because: $"the fallback for '{key}' is its en-US text");
            }

            calls += literal.Count;
        }

        calls.Should().BePositive();
    }

    [Fact]
    public void Each_page_has_exactly_one_h1()
    {
        foreach (var page in Pages)
        {
            Regex.Matches(Page(page), @"<h1[\s>]").Should().HaveCount(1, because: $"{page} has one page heading");
        }

        Regex.Matches(Layout(), @"<h1[\s>]").Should().BeEmpty();
    }

    // ── Links ──────────────────────────────────────────────────────────────────

    [Fact]
    public void Every_href_goes_through_SafeHref()
    {
        foreach (var (page, src) in ContentViews())
        {
            foreach (Match attr in Regex.Matches(src, @"\s(href|src)=""([^""]*)"""))
            {
                attr.Groups[2].Value.Should().StartWith("@SdPage.SafeHref(",
                    because: $"{page}: {attr.Groups[1].Value}=\"{attr.Groups[2].Value}\" must go through SdPage.SafeHref");
            }

            src.Should().NotContain("Html.Raw", because: "rich text is written by UmbracoViewPage, never raw");
        }

        // The layout's only URLs are its own two embedded assets (checked above).
        Regex.Matches(Layout(), @"\s(?:href|src)=""([^""]*)""").Select(m => m.Groups[1].Value)
            .Should().OnlyContain(v => v.StartsWith("/App_Plugins/ThemesCorporate/dist/"));
    }

    [Fact]
    public void Every_image_has_an_alt()
    {
        foreach (var (name, src) in AllViews())
        {
            foreach (Match img in Regex.Matches(src, @"<img\b[^>]*>"))
            {
                img.Value.Should().MatchRegex(@"\salt=""", because: $"{name}: every image needs alt");
            }
        }
    }

    // ── Home ───────────────────────────────────────────────────────────────────

    [Fact]
    public void Home_server_renders_case_and_article_slots()
    {
        var src = Page("Home");

        // corp-work: server cards from the root's corpWorkList, filter labels from the dictionary.
        src.Should().Contain("<corp-work");
        src.Should().Contain("industries=\"@");
        src.Should().Contain("first=\"@WorkFirst\"");
        foreach (var attr in new[] { "all-label", "filter-label", "error-label", "empty-label" })
        {
            src.Should().Contain($"{attr}=\"@dict.T(");
        }

        src.Should().Contain("<a data-case slot=\"items\" href=\"@SdPage.SafeHref(");
        src.Should().Contain("<span data-industry>@dict.Industry(item.Industry)</span>");
        src.Should().Contain("industry-labels=\"@industryLabels\"");
        src.Should().Contain("CorpListing.IndustryLabels(");
        src.Should().Contain("CorpListing.Industries(");
        src.Should().Contain(".Take(WorkFirst)");

        // corp-insights: server rows from the root's corpInsightsList.
        src.Should().Contain("<corp-insights");
        src.Should().Contain("first=\"@InsightsFirst\"");
        src.Should().Contain("<a data-article slot=\"items\" href=\"@SdPage.SafeHref(");
        src.Should().Contain("<time datetime=\"@CorpListing.IsoDate(");
        src.Should().Contain(".Take(InsightsFirst)");

        // Sources: the root's list pages, their kit children, testimonials under the root.
        src.Should().Contain("CorpListing.CorpWorkList").And.Contain("CorpListing.CorpInsightsList");
        src.Should().Contain("KitContentTypes.CaseStudy").And.Contain("KitContentTypes.Article").And.Contain("KitContentTypes.Testimonial");

        // Card and row headings sit under the section's <h2> title.
        src.Should().Contain("<h2 slot=\"title\">");
        Regex.Matches(src, "<h3>").Count.Should().BeGreaterThanOrEqualTo(2);
    }

    [Fact]
    public void Home_card_markup_matches_the_corp_work_shadow_card()
    {
        // In order: optional image (decorative: the link carries the title), industry, title, summary.
        var src = Page("Home");
        var start = src.IndexOf("<a data-case", StringComparison.Ordinal);
        var card = src[start..src.IndexOf("</a>", start, StringComparison.Ordinal)];

        var img = card.IndexOf("<img", StringComparison.Ordinal);
        var industry = card.IndexOf("<span data-industry>", StringComparison.Ordinal);
        var h3 = card.IndexOf("<h3>", StringComparison.Ordinal);
        var p = card.IndexOf("<p>", StringComparison.Ordinal);

        img.Should().BePositive();
        industry.Should().BeGreaterThan(img);
        h3.Should().BeGreaterThan(industry);
        p.Should().BeGreaterThan(h3);
        card.Should().Contain("alt=\"\"");
    }

    [Fact]
    public void Listing_pages_render_the_same_cards()
    {
        Page("WorkList").Should().Contain("<corp-work").And.Contain("<a data-case slot=\"items\"")
            .And.Contain("industry-labels=\"@industryLabels\"").And.Contain("<span data-industry>@dict.Industry(item.Industry)</span>");
        Page("InsightsList").Should().Contain("<corp-insights").And.Contain("<a data-article slot=\"items\"");
    }

    // ── Helpers in Rendering ──────────────────────────────────────────────────

    [Fact]
    public void T_returns_the_dictionary_value()
    {
        var dict = new Mock<ICultureDictionary>();
        dict.Setup(d => d["Corp.ReadMore"]).Returns("Leia mais");

        dict.Object.T("Corp.ReadMore", "Read more").Should().Be("Leia mais");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void T_falls_back_when_the_item_is_missing(string? value)
    {
        var dict = new Mock<ICultureDictionary>();
        dict.Setup(d => d["Corp.ReadMore"]).Returns(value!);

        dict.Object.T("Corp.ReadMore", "Read more").Should().Be("Read more");
        ((ICultureDictionary?)null).T("Corp.ReadMore", "Read more").Should().Be("Read more");
    }

    [Fact]
    public void Industries_are_distinct_as_stored_in_order()
    {
        CorpListing.Industries(new[] { "Retail", "Health", null, "", "Retail", "retail", " Finance" })
            .Should().Be("Retail,Health,retail, Finance");
        CorpListing.Industries(Array.Empty<string?>()).Should().BeEmpty();
    }

    [Fact]
    public void DisplayDate_is_the_long_date_without_the_weekday()
    {
        CorpListing.DisplayDate(new DateTime(2026, 3, 7), System.Globalization.CultureInfo.InvariantCulture)
            .Should().Be("07 March 2026");
    }

    [Fact]
    public void IndustryLabels_are_parallel_to_the_values_without_commas()
    {
        var values = new[] { "Retail", "Health" };
        CorpListing.IndustryLabels(values, v => v == "Retail" ? "Comercio, minorista" : v)
            .Should().Be("Comercio  minorista,Health");
        CorpListing.Industries(new[] { "Retail", null, "Retail", "Health" }).Should().Be("Retail,Health");
    }

    [Fact]
    public void Industry_label_comes_from_Corp_Industry_or_falls_back_to_the_value()
    {
        var dict = new Mock<ICultureDictionary>();
        dict.Setup(d => d["Corp.Industry.Retail"]).Returns("Varejo");
        dict.Setup(d => d["Corp.Industry.Mining"]).Returns(string.Empty);

        dict.Object.Industry("Retail").Should().Be("Varejo");
        dict.Object.Industry("Mining").Should().Be("Mining");
    }

    [Fact]
    public void Home_service_titles_are_h2_without_a_section_title()
    {
        var src = Page("Home");
        src.Should().Contain("<h3 slot=\"title\">@service.Title</h3>").And.Contain("<h2 slot=\"title\">@service.Title</h2>");
    }

    [Fact]
    public void Article_links_back_with_SeeAllInsights()
    {
        Page("Article").Should().Contain("dict.T(\"Corp.SeeAllInsights\"").And.NotContain("Corp.Insights.Title");
    }

    [Fact]
    public void IsoDate_is_culture_invariant()
    {
        CorpListing.IsoDate(new DateTime(2026, 3, 7, 15, 4, 0)).Should().Be("2026-03-07");
    }

    [Fact]
    public void Home_filter_buttons_come_from_every_case_study_not_only_the_first_six()
    {
        // The home page shows six cards, but corp-work filters through GraphQL over all of them,
        // so an industry that only a seventh case study has must still get a button.
        var home = Page("Home");

        var industryLine = home.Split('\n').Single(l => l.Contains("CorpListing.IndustryValues("));
        industryLine.Should().NotContain("cases.Select", because: "cases holds only the first WorkFirst items");
        var source = Regex.Match(industryLine, @"IndustryValues\((\w+)\.").Groups[1].Value;
        home.Should().MatchRegex($@"var {source} = workList\.ChildrenOfType\(KitContentTypes\.CaseStudy\)(?!\.Take)",
            because: "the filter values are read from every case study under the work list");
    }
}
