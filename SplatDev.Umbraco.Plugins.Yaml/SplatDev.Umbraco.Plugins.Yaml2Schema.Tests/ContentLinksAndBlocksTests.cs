using Xunit;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.Blocks;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;
using Umbraco.Cms.Infrastructure.Serialization;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Tests
{
    /// <summary>
    /// Content YAML that links to another node by its YAML alias, and block lists written in the
    /// format Umbraco 17 reads, with their values coerced against the element type.
    /// </summary>
    public class ContentLinksAndBlocksTests
    {
        private static readonly IShortStringHelper Helper = CreateHelper();

        private static IShortStringHelper CreateHelper()
        {
            var helper = new Mock<IShortStringHelper>();
            helper.Setup(x => x.CleanStringForSafeAlias(It.IsAny<string>())).Returns((string s) => s);
            helper.Setup(x => x.CleanString(It.IsAny<string>(), It.IsAny<CleanStringType>()))
                  .Returns((string s, CleanStringType _) => s);
            return helper.Object;
        }

        private static SystemTextJsonSerializer Serializer() => new(new DefaultJsonSerializerEncoderFactory());

        private static Property Prop(string alias, string editor, ValueStorageType storage, ContentVariation variation = ContentVariation.Nothing) =>
            new(new PropertyType(Helper, editor, storage, alias) { Variations = variation });

        private sealed class Node
        {
            public Mock<IContent> Mock { get; } = new();
            public Guid Key { get; } = Guid.NewGuid();
            public List<(string Alias, object? Value, string? Culture)> Values { get; } = new();

            public Node(string name, ContentVariation variation, string[] publishedCultures, bool published, params Property[] props)
            {
                Mock.SetupGet(x => x.Key).Returns(Key);
                Mock.SetupGet(x => x.Name).Returns(name);
                Mock.SetupGet(x => x.Properties).Returns(new PropertyCollection(props));
                Mock.SetupGet(x => x.PublishedCultures).Returns(publishedCultures);
                Mock.SetupGet(x => x.Published).Returns(published);
                var type = new Mock<ISimpleContentType>();
                type.SetupGet(x => x.Variations).Returns(variation);
                Mock.SetupGet(x => x.ContentType).Returns(type.Object);
                Mock.Setup(x => x.SetValue(It.IsAny<string>(), It.IsAny<object?>(), It.IsAny<string?>(), It.IsAny<string?>()))
                    .Callback((string a, object? v, string? c, string? _) => Values.Add((a, v, c)));
            }
        }

        private sealed class Fixture
        {
            public Mock<IContentService> ContentService { get; } = new();
            public Mock<IContentTypeService> ContentTypeService { get; } = new();
            public Mock<ILanguageService> LanguageService { get; } = new();
            public Mock<ILogger<ContentCreator>> Logger { get; } = new();
            public List<string> Calls { get; } = new();
            private readonly Dictionary<string, Node> _byName = new();

            public Fixture(ContentVariation pageVariation, params string[] languages)
            {
                var pageType = new Mock<IContentType>();
                pageType.SetupGet(x => x.Alias).Returns("page");
                pageType.SetupGet(x => x.Variations).Returns(pageVariation);
                ContentTypeService.Setup(x => x.Get("page")).Returns(pageType.Object);

                ContentService
                    .Setup(x => x.Create(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<string>(), It.IsAny<int>()))
                    .Returns((string name, int _, string _, int _) => _byName[name].Mock.Object);
                ContentService
                    .Setup(x => x.Save(It.IsAny<IContent>(), It.IsAny<int?>(), It.IsAny<ContentScheduleCollection>()))
                    .Callback((IContent c, int? _, ContentScheduleCollection? _) => Calls.Add("save:" + c.Name));
                ContentService
                    .Setup(x => x.Publish(It.IsAny<IContent>(), It.IsAny<string[]>(), It.IsAny<int>()))
                    .Callback((IContent c, string[] cultures, int _) => Calls.Add($"publish:{c.Name}:{string.Join(",", cultures)}"));

                LanguageService.Setup(x => x.GetAllAsync())
                    .ReturnsAsync(languages.Select(iso => Mock.Of<ILanguage>(l => l.IsoCode == iso)).ToList());
                LanguageService.Setup(x => x.GetDefaultIsoCodeAsync()).ReturnsAsync(languages.FirstOrDefault() ?? "en-US");
            }

            public Node Add(Node node, string name)
            {
                _byName[name] = node;
                return node;
            }

            public ContentCreator Creator() => new(
                ContentService.Object, ContentTypeService.Object, new Mock<IMediaService>().Object,
                Logger.Object, LanguageService.Object);

            public int Warnings() => Logger.Invocations.Count(i =>
                i.Method.Name == nameof(ILogger.Log) && (LogLevel)i.Arguments[0] == LogLevel.Warning);
        }

        private static Dictionary<object, object> ContentLink(string alias, string title) =>
            new() { ["content"] = alias, ["title"] = title };

        private static MultiUrlPickerValueEditor.LinkDto ReadLink(object? stored)
        {
            var links = Serializer().Deserialize<List<MultiUrlPickerValueEditor.LinkDto>>((string)stored!);
            return Assert.Single(links!);
        }

        // ── Node-reference links ──────────────────────────────────────────────

        [Fact]
        public void Content_link_resolves_to_the_node_with_that_yaml_alias()
        {
            var f = new Fixture(ContentVariation.Culture, "en-US", "es-ES");
            var home = f.Add(new Node("Home", ContentVariation.Culture, new[] { "en-US", "es-ES" }, true,
                Prop("ctaLink", "Umbraco.MultiUrlPicker", ValueStorageType.Ntext, ContentVariation.Culture)), "Home");
            var contact = f.Add(new Node("Contact", ContentVariation.Culture, new[] { "en-US", "es-ES" }, true), "Contact");

            f.Creator().CreateContent(new List<YamlContent>
            {
                new()
                {
                    Alias = "home", Name = "Home", Type = "page", Published = true,
                    Cultures = new()
                    {
                        ["en-US"] = new() { Name = "Home", Properties = new() { ["ctaLink"] = ContentLink("contact", "Get in touch") } },
                        ["es-ES"] = new() { Name = "Inicio", Properties = new() { ["ctaLink"] = ContentLink("contact", "Contáctanos") } },
                    },
                    Children = new()
                    {
                        new() { Alias = "contact", Name = "Contact", Type = "page", Published = true,
                                Cultures = new() { ["en-US"] = new() { Name = "Contact" }, ["es-ES"] = new() { Name = "Contacto" } } },
                    },
                },
            });

            var links = home.Values.Where(v => v.Alias == "ctaLink").ToList();
            Assert.Equal(new[] { "en-US", "es-ES" }, links.Select(l => l.Culture));
            var en = ReadLink(links[0].Value);
            Assert.Equal(Constants.UdiEntityType.Document, en.Udi!.EntityType);
            Assert.Equal(contact.Key, en.Udi.Guid);
            Assert.Null(en.Url);
            Assert.Equal("Get in touch", en.Name);
            Assert.Equal("Contáctanos", ReadLink(links[1].Value).Name);

            // The link is written once the target exists, then saved and re-published in exactly
            // the cultures that were published (Umbraco 17's Publish does not save).
            Assert.Equal(new[]
            {
                "save:Home", "publish:Home:en-US,es-ES",
                "save:Contact", "publish:Contact:en-US,es-ES",
                "save:Home", "publish:Home:en-US,es-ES",
            }, f.Calls);
        }

        [Fact]
        public void Content_link_to_an_updated_node_uses_its_key()
        {
            var f = new Fixture(ContentVariation.Nothing, "en-US");
            var existing = new Node("Contact", ContentVariation.Nothing, Array.Empty<string>(), true);
            existing.Mock.SetupGet(x => x.TemplateId).Returns(1);
            f.ContentService.Setup(x => x.GetRootContent()).Returns(new[] { existing.Mock.Object });
            var page = f.Add(new Node("Page", ContentVariation.Nothing, Array.Empty<string>(), true,
                Prop("link", "Umbraco.MultiUrlPicker", ValueStorageType.Ntext)), "Page");

            f.Creator().CreateContent(new List<YamlContent>
            {
                new() { Alias = "contact", Name = "Contact", Update = true, Values = new() },
                new() { Alias = "page", Name = "Page", Type = "page", Published = true,
                        Values = new() { ["link"] = ContentLink("contact", "Contact us") } },
            });

            var link = Assert.Single(page.Values.Where(v => v.Alias == "link"));
            Assert.Null(link.Culture);
            Assert.Equal(existing.Key, ReadLink(link.Value).Udi!.Guid);
            Assert.Equal(new[] { "save:Contact", "save:Page", "publish:Page:", "save:Page", "publish:Page:" }, f.Calls);
        }

        [Fact]
        public void Unknown_content_alias_is_warned_about_and_left_empty()
        {
            var f = new Fixture(ContentVariation.Nothing, "en-US");
            var page = f.Add(new Node("Page", ContentVariation.Nothing, Array.Empty<string>(), true,
                Prop("link", "Umbraco.MultiUrlPicker", ValueStorageType.Ntext)), "Page");

            var ex = Record.Exception(() => f.Creator().CreateContent(new List<YamlContent>
            {
                new() { Alias = "page", Name = "Page", Type = "page", Published = true,
                        Values = new() { ["link"] = ContentLink("nowhere", "Lost") } },
            }));

            Assert.Null(ex);
            Assert.DoesNotContain(page.Values, v => v.Alias == "link");
            Assert.Equal(new[] { "save:Page", "publish:Page:" }, f.Calls);
            Assert.True(f.Warnings() >= 1);
        }

        [Fact]
        public void Url_links_still_store_the_url()
        {
            var f = new Fixture(ContentVariation.Nothing, "en-US");
            var page = f.Add(new Node("Page", ContentVariation.Nothing, Array.Empty<string>(), true,
                Prop("link", "Umbraco.MultiUrlPicker", ValueStorageType.Ntext)), "Page");

            f.Creator().CreateContent(new List<YamlContent>
            {
                new() { Alias = "page", Name = "Page", Type = "page", Published = true,
                        Values = new() { ["link"] = new Dictionary<object, object> { ["url"] = "https://example.com/", ["title"] = "Out" } } },
            });

            var stored = Assert.Single(page.Values.Where(v => v.Alias == "link"));
            var link = ReadLink(stored.Value);
            Assert.Equal("https://example.com/", link.Url);
            Assert.Null(link.Udi);
        }

        // ── Blocks ────────────────────────────────────────────────────────────

        private static Mock<IContentType> ElementType(Guid key, params IPropertyType[] props)
        {
            var type = new Mock<IContentType>();
            type.SetupGet(x => x.Key).Returns(key);
            type.SetupGet(x => x.Alias).Returns("item");
            type.SetupGet(x => x.IsElement).Returns(true);
            type.SetupGet(x => x.CompositionPropertyTypes).Returns(props);
            type.SetupGet(x => x.PropertyTypes).Returns(props);
            return type;
        }

        [Fact]
        public void Block_list_is_written_in_the_current_format_with_coerced_values()
        {
            var f = new Fixture(ContentVariation.Nothing, "en-US");
            var elementKey = Guid.NewGuid();
            f.ContentTypeService.Setup(x => x.Get("item")).Returns(ElementType(elementKey,
                new PropertyType(Helper, "Umbraco.TextBox", ValueStorageType.Nvarchar, "title"),
                new PropertyType(Helper, "Umbraco.TrueFalse", ValueStorageType.Integer, "featured"),
                new PropertyType(Helper, "Umbraco.MultiUrlPicker", ValueStorageType.Ntext, "link")).Object);
            var page = f.Add(new Node("Page", ContentVariation.Nothing, Array.Empty<string>(), true,
                Prop("items", "Umbraco.BlockList", ValueStorageType.Ntext)), "Page");

            f.Creator().CreateContent(new List<YamlContent>
            {
                new()
                {
                    Alias = "page", Name = "Page", Type = "page", Published = true,
                    Values = new()
                    {
                        ["items"] = new List<object>
                        {
                            new Dictionary<object, object>
                            {
                                ["$type"] = "item", ["title"] = "One", ["featured"] = "true",
                                ["link"] = new Dictionary<object, object> { ["url"] = "/x/", ["title"] = "X" },
                            },
                        },
                    },
                },
            });

            var stored = (string)Assert.Single(page.Values.Where(v => v.Alias == "items")).Value!;
            var value = Serializer().Deserialize<BlockListValue>(stored)!;
            var content = Assert.Single(value.ContentData);
            Assert.Equal(elementKey, content.ContentTypeKey);
            Assert.Equal(content.Key, Assert.Single(value.GetLayouts()!).ContentKey);
            Assert.Equal(content.Key, Assert.Single(value.Expose).ContentKey);

            var json = JsonNode.Parse(stored)!;
            var values = json["contentData"]![0]!["values"]!.AsArray();
            Assert.Equal("One", (string?)values.Single(v => (string?)v!["alias"] == "title")!["value"]);
            Assert.Equal(1, (int?)values.Single(v => (string?)v!["alias"] == "featured")!["value"]);
            Assert.Equal("Umbraco.TrueFalse", (string?)values.Single(v => (string?)v!["alias"] == "featured")!["editorAlias"]);
            var link = (string?)values.Single(v => (string?)v!["alias"] == "link")!["value"];
            Assert.Equal("/x/", ReadLink(link).Url);
        }

        [Fact]
        public void Content_link_inside_a_block_is_warned_about_and_left_out()
        {
            var f = new Fixture(ContentVariation.Nothing, "en-US");
            f.ContentTypeService.Setup(x => x.Get("item")).Returns(ElementType(Guid.NewGuid(),
                new PropertyType(Helper, "Umbraco.TextBox", ValueStorageType.Nvarchar, "title"),
                new PropertyType(Helper, "Umbraco.MultiUrlPicker", ValueStorageType.Ntext, "link")).Object);
            var page = f.Add(new Node("Page", ContentVariation.Nothing, Array.Empty<string>(), true,
                Prop("items", "Umbraco.BlockList", ValueStorageType.Ntext)), "Page");

            f.Creator().CreateContent(new List<YamlContent>
            {
                new()
                {
                    Alias = "page", Name = "Page", Type = "page", Published = true,
                    Values = new()
                    {
                        ["items"] = new List<object>
                        {
                            new Dictionary<object, object> { ["$type"] = "item", ["title"] = "One", ["link"] = ContentLink("page", "Self") },
                        },
                    },
                },
            });

            var stored = (string)Assert.Single(page.Values.Where(v => v.Alias == "items")).Value!;
            var values = JsonNode.Parse(stored)!["contentData"]![0]!["values"]!.AsArray();
            Assert.Equal(new[] { "title" }, values.Select(v => (string?)v!["alias"]));
            Assert.True(f.Warnings() >= 1);
        }
    }
}
