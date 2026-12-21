using Xunit;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Tests
{
    public class CultureVariationTests
    {
        private static IShortStringHelper ShortStringHelper()
        {
            var helper = new Mock<IShortStringHelper>();
            helper.Setup(x => x.CleanStringForSafeAlias(It.IsAny<string>()))
                  .Returns((string s) => s.ToLower().Replace(" ", ""));
            helper.Setup(x => x.CleanString(It.IsAny<string>(), It.IsAny<CleanStringType>()))
                  .Returns((string s, CleanStringType _) => s);
            return helper.Object;
        }

        private static void VerifyWarning<T>(Mock<ILogger<T>> logger, Func<Times> times)
        {
            logger.Verify(x => x.Log(
                LogLevel.Warning,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((_, _) => true),
                It.IsAny<Exception?>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()), times);
        }

        // ── Document types ────────────────────────────────────────────────────

        private (Mock<IContentTypeService>, Mock<ILogger<DocumentTypeCreator>>, DocumentTypeCreator) BuildDocTypeCreator()
        {
            var contentTypeService = new Mock<IContentTypeService>();
            var dataTypeService = new Mock<IDataTypeService>();
            dataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(new Mock<IDataType>().Object);
            var logger = new Mock<ILogger<DocumentTypeCreator>>();
            var creator = new DocumentTypeCreator(
                contentTypeService.Object, dataTypeService.Object, new Mock<ITemplateService>().Object,
                ShortStringHelper(), logger.Object);
            return (contentTypeService, logger, creator);
        }

        private static YamlDocumentType PageType(bool? typeVaries, bool? propertyVaries) => new()
        {
            Alias = "page", Name = "Page", Icon = "icon-document",
            VariesByCulture = typeVaries,
            Tabs = new List<YamlTab>
            {
                new()
                {
                    Name = "Content",
                    Properties = new List<YamlProperty>
                    {
                        new() { Alias = "title", Name = "Title", DataType = "textString", VariesByCulture = propertyVaries },
                    },
                },
            },
        };

        [Fact]
        public void DocType_variesByCulture_sets_ContentVariation_Culture()
        {
            var (service, _, creator) = BuildDocTypeCreator();
            IContentType? saved = null;
            service.Setup(x => x.Save(It.IsAny<IContentType>(), It.IsAny<int>()))
                   .Callback((IContentType ct, int _) => saved = ct);

            creator.CreateDocumentTypes(new List<YamlDocumentType> { PageType(true, true) });

            Assert.NotNull(saved);
            Assert.Equal(ContentVariation.Culture, saved!.Variations);
            Assert.Equal(ContentVariation.Culture, saved.PropertyTypes.Single(p => p.Alias == "title").Variations);
        }

        [Fact]
        public void DocType_without_variesByCulture_stays_invariant()
        {
            var (service, _, creator) = BuildDocTypeCreator();
            IContentType? saved = null;
            service.Setup(x => x.Save(It.IsAny<IContentType>(), It.IsAny<int>()))
                   .Callback((IContentType ct, int _) => saved = ct);

            creator.CreateDocumentTypes(new List<YamlDocumentType> { PageType(null, null) });

            Assert.Equal(ContentVariation.Nothing, saved!.Variations);
            Assert.Equal(ContentVariation.Nothing, saved.PropertyTypes.Single().Variations);
        }

        [Fact]
        public void Property_variesByCulture_on_invariant_type_is_ignored_with_warning()
        {
            var (service, logger, creator) = BuildDocTypeCreator();
            IContentType? saved = null;
            service.Setup(x => x.Save(It.IsAny<IContentType>(), It.IsAny<int>()))
                   .Callback((IContentType ct, int _) => saved = ct);

            creator.CreateDocumentTypes(new List<YamlDocumentType> { PageType(false, true) });

            Assert.Equal(ContentVariation.Nothing, saved!.Variations);
            Assert.Equal(ContentVariation.Nothing, saved.PropertyTypes.Single().Variations);
            VerifyWarning(logger, Times.Once);
        }

        [Fact]
        public void Update_path_applies_variation_change()
        {
            var (service, _, creator) = BuildDocTypeCreator();
            var helper = ShortStringHelper();
            var existing = new ContentType(helper, -1) { Alias = "page", Name = "Page", Variations = ContentVariation.Nothing };
            var group = new PropertyGroup(false) { Name = "Content", Alias = "content" };
            group.PropertyTypes!.Add(new PropertyType(helper, "Umbraco.TextBox", ValueStorageType.Nvarchar, "title") { Name = "Title" });
            existing.PropertyGroups.Add(group);
            service.Setup(x => x.Get("page")).Returns(existing);

            var yaml = PageType(true, true);
            yaml.Update = true;
            creator.CreateDocumentTypes(new List<YamlDocumentType> { yaml });

            Assert.Equal(ContentVariation.Culture, existing.Variations);
            Assert.Equal(ContentVariation.Culture, existing.PropertyTypes.Single(p => p.Alias == "title").Variations);
            service.Verify(x => x.Save(existing, It.IsAny<int>()), Times.Once);
        }

        [Fact]
        public void Update_path_without_variesByCulture_leaves_variation_alone()
        {
            var (service, _, creator) = BuildDocTypeCreator();
            var helper = ShortStringHelper();
            var existing = new ContentType(helper, -1) { Alias = "page", Name = "Page", Variations = ContentVariation.Culture };
            service.Setup(x => x.Get("page")).Returns(existing);

            var yaml = PageType(null, null);
            yaml.Update = true;
            creator.CreateDocumentTypes(new List<YamlDocumentType> { yaml });

            Assert.Equal(ContentVariation.Culture, existing.Variations);
        }

        [Fact]
        public void VariesByCulture_keys_deserialise_from_yaml()
        {
            var path = System.IO.Path.Combine(System.IO.Path.GetTempPath(), $"culture-{Guid.NewGuid():N}.yml");
            System.IO.File.WriteAllText(path,
                "documentTypes:\n"
                + "  - alias: page\n"
                + "    name: Page\n"
                + "    variesByCulture: true\n"
                + "    tabs:\n"
                + "      - name: Content\n"
                + "        properties:\n"
                + "          - alias: title\n"
                + "            name: Title\n"
                + "            dataType: textString\n"
                + "            variesByCulture: true\n"
                + "content:\n"
                + "  - alias: home\n"
                + "    name: Home\n"
                + "    documentType: page\n"
                + "    cultures:\n"
                + "      en-US:\n"
                + "        name: Home\n"
                + "        properties:\n"
                + "          title: Hello\n"
                + "      pt-BR:\n"
                + "        name: Início\n"
                + "        isPublished: false\n");
            try
            {
                var root = new YamlParser().ParseYaml(path).Umbraco;
                Assert.True(root.DocumentTypes[0].VariesByCulture);
                Assert.True(root.DocumentTypes[0].Tabs[0].Properties[0].VariesByCulture);
                var cultures = root.Content[0].Cultures;
                Assert.Equal(2, cultures.Count);
                Assert.Equal("Hello", cultures["en-US"].Properties["title"]);
                Assert.True(cultures["en-US"].IsPublished);
                Assert.False(cultures["pt-BR"].IsPublished);
            }
            finally
            {
                System.IO.File.Delete(path);
            }
        }

        // ── Content ───────────────────────────────────────────────────────────

        private sealed class ContentFixture
        {
            public Mock<IContentService> ContentService { get; } = new();
            public Mock<IContentTypeService> ContentTypeService { get; } = new();
            public Mock<ILanguageService> LanguageService { get; } = new();
            public Mock<ILogger<ContentCreator>> Logger { get; } = new();
            public Mock<IContent> Content { get; } = new();
            public List<string> Calls { get; } = new();
            public ContentCreator Creator { get; }

            public ContentFixture(ContentVariation typeVariation, params string[] siteLanguages)
            {
                var helper = ShortStringHelper();
                var props = new PropertyCollection
                {
                    new Property(new PropertyType(helper, "Umbraco.TextBox", ValueStorageType.Nvarchar, "title")
                        { Variations = ContentVariation.Culture }),
                    new Property(new PropertyType(helper, "Umbraco.TextBox", ValueStorageType.Nvarchar, "code")
                        { Variations = ContentVariation.Nothing }),
                };
                Content.Setup(x => x.Properties).Returns(props);

                var contentType = new Mock<IContentType>();
                contentType.Setup(x => x.Alias).Returns("page");
                contentType.Setup(x => x.Variations).Returns(typeVariation);
                ContentTypeService.Setup(x => x.Get(It.IsAny<string>())).Returns(contentType.Object);

                ContentService
                    .Setup(x => x.Create(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<string>(), It.IsAny<int>()))
                    .Returns(Content.Object);
                ContentService
                    .Setup(x => x.Save(It.IsAny<IContent>(), It.IsAny<int?>(), It.IsAny<ContentScheduleCollection>()))
                    .Callback(() => Calls.Add("save"));
                ContentService
                    .Setup(x => x.Publish(It.IsAny<IContent>(), It.IsAny<string[]>(), It.IsAny<int>()))
                    .Callback((IContent _, string[] cultures, int _) => Calls.Add("publish:" + string.Join(",", cultures)));

                var languages = siteLanguages.Select(iso =>
                {
                    var lang = new Mock<ILanguage>();
                    lang.Setup(x => x.IsoCode).Returns(iso);
                    return lang.Object;
                }).ToList();
                LanguageService.Setup(x => x.GetAllAsync()).ReturnsAsync(languages);
                LanguageService.Setup(x => x.GetDefaultIsoCodeAsync()).ReturnsAsync(siteLanguages.FirstOrDefault() ?? "en-US");

                Creator = new ContentCreator(
                    ContentService.Object, ContentTypeService.Object, new Mock<IMediaService>().Object,
                    Logger.Object, LanguageService.Object);
            }
        }

        private static YamlContent CulturedHome(bool published = true) => new()
        {
            Alias = "home", Name = "Home", Type = "page", Published = published,
            Values = new() { { "code", "H1" } },
            Cultures = new Dictionary<string, YamlContentCulture>
            {
                ["en-US"] = new() { Name = "Home", Properties = new() { { "title", "Hello" } } },
                ["pt-BR"] = new() { Name = "Início", Properties = new() { { "title", "Olá" } } },
            },
        };

        [Fact]
        public void Content_cultures_set_names_and_values_per_culture()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR");

            f.Creator.CreateContent(new List<YamlContent> { CulturedHome() });

            f.Content.Verify(x => x.SetCultureName("Home", "en-US"), Times.Once);
            f.Content.Verify(x => x.SetCultureName("Início", "pt-BR"), Times.Once);
            f.Content.Verify(x => x.SetValue("title", "Hello", "en-US", null), Times.Once);
            f.Content.Verify(x => x.SetValue("title", "Olá", "pt-BR", null), Times.Once);
            // Top-level properties are the invariant ones.
            f.Content.Verify(x => x.SetValue("code", "H1", null, null), Times.Once);
        }

        [Fact]
        public void Content_cultures_publish_saves_first_then_publishes_listed_cultures()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR", "es-ES");
            var yaml = CulturedHome();
            yaml.Cultures["es-ES"] = new YamlContentCulture
            {
                Name = "Inicio", IsPublished = false, Properties = new() { { "title", "Hola" } },
            };

            f.Creator.CreateContent(new List<YamlContent> { yaml });

            Assert.Equal(new[] { "save", "publish:en-US,pt-BR" }, f.Calls);
            // The unpublished culture is still written, just not published.
            f.Content.Verify(x => x.SetCultureName("Inicio", "es-ES"), Times.Once);
        }

        [Fact]
        public void Content_cultures_are_not_published_when_content_is_not_published()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR");

            f.Creator.CreateContent(new List<YamlContent> { CulturedHome(published: false) });

            Assert.Equal(new[] { "save" }, f.Calls);
        }

        [Fact]
        public void Invariant_content_still_publishes_with_empty_culture_array()
        {
            var f = new ContentFixture(ContentVariation.Nothing, "en-US");

            f.Creator.CreateContent(new List<YamlContent>
            {
                new() { Alias = "home", Name = "Home", Type = "page", Published = true, Values = new() { { "code", "H1" } } },
            });

            Assert.Equal(new[] { "save", "publish:" }, f.Calls);
            f.Content.Verify(x => x.SetValue("code", "H1", null, null), Times.Once);
            f.Content.Verify(x => x.SetCultureName(It.IsAny<string?>(), It.IsAny<string?>()), Times.Never);
        }

        [Fact]
        public void Unknown_culture_is_skipped_with_warning()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-US");
            var yaml = CulturedHome();
            yaml.Cultures = new Dictionary<string, YamlContentCulture>
            {
                ["en-US"] = new() { Name = "Home", Properties = new() { { "title", "Hello" } } },
                ["fr-FR"] = new() { Name = "Accueil", Properties = new() { { "title", "Bonjour" } } },
            };

            var ex = Record.Exception(() => f.Creator.CreateContent(new List<YamlContent> { yaml }));

            Assert.Null(ex);
            f.Content.Verify(x => x.SetCultureName(It.IsAny<string?>(), "fr-FR"), Times.Never);
            f.Content.Verify(x => x.SetValue(It.IsAny<string>(), It.IsAny<object?>(), "fr-FR", It.IsAny<string?>()), Times.Never);
            VerifyWarning(f.Logger, Times.AtLeastOnce);
            Assert.Equal(new[] { "save", "publish:en-US" }, f.Calls);
        }

        [Fact]
        public void Culture_codes_match_site_languages_case_insensitively()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-us", "pt-br");

            f.Creator.CreateContent(new List<YamlContent> { CulturedHome() });

            // The site's own casing is what reaches Umbraco.
            f.Content.Verify(x => x.SetCultureName("Home", "en-us"), Times.Once);
            Assert.Equal(new[] { "save", "publish:en-us,pt-br" }, f.Calls);
        }

        [Fact]
        public void Cultures_on_an_invariant_type_are_ignored_with_warning()
        {
            var f = new ContentFixture(ContentVariation.Nothing, "en-US", "pt-BR");

            f.Creator.CreateContent(new List<YamlContent> { CulturedHome() });

            f.Content.Verify(x => x.SetCultureName(It.IsAny<string?>(), It.IsAny<string?>()), Times.Never);
            VerifyWarning(f.Logger, Times.AtLeastOnce);
            Assert.Equal(new[] { "save", "publish:" }, f.Calls);
        }

        [Fact]
        public void Varying_property_at_top_level_without_cultures_is_skipped_with_warning()
        {
            // A culture-varying property set without a culture throws in Umbraco, and the throw
            // aborted the whole content list. It is skipped and warned about instead.
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR");
            var yaml = new YamlContent
            {
                Alias = "home", Name = "Home", Type = "page", Published = true,
                Values = new() { { "title", "Hello" }, { "code", "H1" } },
            };

            var ex = Record.Exception(() => f.Creator.CreateContent(new List<YamlContent> { yaml }));

            Assert.Null(ex);
            f.Content.Verify(x => x.SetValue("title", It.IsAny<object?>(), It.IsAny<string?>(), It.IsAny<string?>()), Times.Never);
            f.Content.Verify(x => x.SetValue("code", "H1", null, null), Times.Once);
            VerifyWarning(f.Logger, Times.AtLeastOnce);
        }

        [Fact]
        public void Varying_type_without_cultures_gets_the_default_language_name_and_publishes_it()
        {
            // Umbraco will not save culture-variant content that has no culture name at all.
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR");
            var yaml = new YamlContent
            {
                Alias = "home", Name = "Home", Type = "page", Published = true,
                Values = new() { { "code", "H1" } },
            };

            f.Creator.CreateContent(new List<YamlContent> { yaml });

            f.Content.Verify(x => x.SetCultureName("Home", "en-US"), Times.Once);
            f.Content.Verify(x => x.SetCultureName(It.IsAny<string?>(), "pt-BR"), Times.Never);
            Assert.Equal(new[] { "save", "publish:en-US" }, f.Calls);
        }

        [Fact]
        public void Update_path_applies_cultures()
        {
            var f = new ContentFixture(ContentVariation.Culture, "en-US", "pt-BR");
            var simpleType = new Mock<ISimpleContentType>();
            simpleType.Setup(x => x.Alias).Returns("page");
            simpleType.Setup(x => x.Variations).Returns(ContentVariation.Culture);
            f.Content.Setup(x => x.Name).Returns("Home");
            f.Content.Setup(x => x.TemplateId).Returns(1);
            f.Content.Setup(x => x.ContentType).Returns(simpleType.Object);
            f.ContentService.Setup(x => x.GetRootContent()).Returns(new[] { f.Content.Object });

            var yaml = CulturedHome();
            yaml.Update = true;
            f.Creator.CreateContent(new List<YamlContent> { yaml });

            f.Content.Verify(x => x.SetCultureName("Início", "pt-BR"), Times.Once);
            f.Content.Verify(x => x.SetValue("title", "Olá", "pt-BR", null), Times.Once);
            Assert.Equal(new[] { "save", "publish:en-US,pt-BR" }, f.Calls);
        }
    }
}
