using Xunit;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Nodes;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.Blocks;
using Umbraco.Cms.Infrastructure.Serialization;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Tests
{
    /// <summary>
    /// The block JSON Yaml2Schema writes. The current (Umbraco 15+) shape is pinned against the
    /// value Umbraco's own block models produce through Umbraco's own serializer, so it is never
    /// written from memory. The legacy shape is what Umbraco 13 reads; it is built here too
    /// because the builder takes the format as a parameter, so this net10 project covers both.
    /// </summary>
    public class BlockValueBuilderTests
    {
        private static readonly Guid ElementType = Guid.Parse("11111111-1111-1111-1111-111111111111");
        private static readonly Guid KeyA = Guid.Parse("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        private static readonly Guid KeyB = Guid.Parse("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");

        private static SystemTextJsonSerializer Serializer() => new(new DefaultJsonSerializerEncoderFactory());

        private static Func<Guid> Keys(params Guid[] keys)
        {
            var queue = new Queue<Guid>(keys);
            return () => queue.Dequeue();
        }

        private static IPropertyType PropertyType(string alias, string editorAlias)
        {
            var type = new Mock<IPropertyType>();
            type.SetupGet(x => x.Alias).Returns(alias);
            type.SetupGet(x => x.PropertyEditorAlias).Returns(editorAlias);
            return type.Object;
        }

        private static BlockItemInput Item(string title, int count) => new(
            ElementType,
            new List<BlockPropertyInput>
            {
                new("title", title, "Umbraco.TextBox"),
                new("count", count, "Umbraco.Integer"),
            });

        private static BlockItemData UmbracoItem(Guid key, string title, int count) => new(key, ElementType, "item")
        {
            Values = new List<BlockPropertyValue>
            {
                new() { Alias = "title", Value = title, PropertyType = PropertyType("title", "Umbraco.TextBox") },
                new() { Alias = "count", Value = count, PropertyType = PropertyType("count", "Umbraco.Integer") },
            },
        };

        private static void AssertSameJson(string expected, string actual) =>
            Assert.True(
                JsonNode.DeepEquals(JsonNode.Parse(expected), JsonNode.Parse(actual)),
                $"Expected (from Umbraco's models):\n{expected}\nActual (builder):\n{actual}");

        [Fact]
        public void Current_block_list_matches_umbracos_own_models()
        {
            var expected = new BlockListValue(new[] { new BlockListLayoutItem(KeyA), new BlockListLayoutItem(KeyB) })
            {
                ContentData = new List<BlockItemData> { UmbracoItem(KeyA, "One", 1), UmbracoItem(KeyB, "Two", 2) },
                Expose = new List<BlockItemVariation> { new(KeyA, null, null), new(KeyB, null, null) },
            };

            var actual = BlockValueBuilder.BuildList(
                new[] { Item("One", 1), Item("Two", 2) }, BlockValueFormat.Current, Keys(KeyA, KeyB));

            AssertSameJson(Serializer().Serialize(expected), BlockValueBuilder.ToJson(actual));
        }

        [Fact]
        public void Current_single_block_matches_umbracos_own_models()
        {
            var expected = new SingleBlockValue(new SingleBlockLayoutItem { ContentKey = KeyA })
            {
                ContentData = new List<BlockItemData> { UmbracoItem(KeyA, "One", 1) },
                Expose = new List<BlockItemVariation> { new(KeyA, null, null) },
            };

            var actual = BlockValueBuilder.BuildSingle(Item("One", 1), BlockValueFormat.Current, Keys(KeyA));

            AssertSameJson(Serializer().Serialize(expected), BlockValueBuilder.ToJson(actual));
        }

        [Fact]
        public void Current_block_list_reads_back_through_umbracos_serializer()
        {
            var json = BlockValueBuilder.ToJson(BlockValueBuilder.BuildList(
                new[] { Item("One", 1) }, BlockValueFormat.Current, Guid.NewGuid));

            var value = Serializer().Deserialize<BlockListValue>(json);

            Assert.NotNull(value);
            var layout = Assert.Single(value!.GetLayouts()!);
            var content = Assert.Single(value.ContentData);
            Assert.Equal(content.Key, layout.ContentKey);
            Assert.Equal(ElementType, content.ContentTypeKey);
            Assert.Equal(new[] { "title", "count" }, content.Values.Select(v => v.Alias));
            var exposed = Assert.Single(value.Expose);
            Assert.Equal(content.Key, exposed.ContentKey);
            Assert.Null(exposed.Culture);
            Assert.Empty(value.SettingsData);
        }

        [Fact]
        public void Legacy_block_list_keeps_the_umbraco_13_shape()
        {
            var json = BlockValueBuilder.ToJson(BlockValueBuilder.BuildList(
                new[] { Item("One", 1) }, BlockValueFormat.Legacy, Keys(KeyA)));

            var node = JsonNode.Parse(json)!.AsObject();
            var udi = "umb://element/" + KeyA.ToString("N");
            Assert.Equal(udi, (string?)node["layout"]!["Umbraco.BlockList"]![0]!["contentUdi"]);
            var content = node["contentData"]![0]!.AsObject();
            Assert.Equal(udi, (string?)content["udi"]);
            Assert.Equal(ElementType.ToString(), (string?)content["contentTypeKey"]);
            Assert.Equal("One", (string?)content["title"]);
            Assert.Equal(1, (int?)content["count"]);
            Assert.Empty(node["settingsData"]!.AsArray());
            Assert.False(node.ContainsKey("expose"), "Umbraco 13 has no expose list");
        }

        [Fact]
        public void Legacy_single_block_keeps_the_object_layout()
        {
            var json = BlockValueBuilder.ToJson(BlockValueBuilder.BuildSingle(
                Item("One", 1), BlockValueFormat.Legacy, Keys(KeyA)));

            var node = JsonNode.Parse(json)!;
            Assert.Equal("umb://element/" + KeyA.ToString("N"), (string?)node["layout"]!["Umbraco.SingleBlock"]!["contentUdi"]);
            Assert.Equal("One", (string?)node["contentData"]![0]!["title"]);
        }
    }
}
