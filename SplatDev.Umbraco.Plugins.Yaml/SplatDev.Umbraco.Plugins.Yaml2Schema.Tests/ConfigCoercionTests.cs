using Xunit;
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using YamlDotNet.Core;
using YamlDotNet.RepresentationModel;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Tests
{
    /// <summary>
    /// Data-type <c>config</c> values reach Umbraco typed: a plain YAML <c>false</c> is a bool,
    /// not the string "false" that Umbraco reads as truthy.
    /// </summary>
    public class ConfigCoercionTests : IDisposable
    {
        private readonly string _path = Path.Combine(Path.GetTempPath(), $"config-coercion-{Guid.NewGuid():N}.yml");

        public void Dispose()
        {
            if (File.Exists(_path)) File.Delete(_path);
        }

        private Dictionary<string, object> ParseConfig(string configYaml)
        {
            var yaml = "dataTypes:\n"
                     + "  - alias: picker\n"
                     + "    name: Picker\n"
                     + "    editorUiAlias: Umbraco.MediaPicker3\n"
                     + "    config:\n"
                     + string.Join("\n", configYaml.Split('\n').Select(l => "      " + l)) + "\n";
            File.WriteAllText(_path, yaml);
            return new YamlParser().ParseYaml(_path).Umbraco.DataTypes[0].Config;
        }

        [Fact]
        public void Plain_bools_become_bool()
        {
            var config = ParseConfig("multiple: false\nshowAlpha: true");

            Assert.IsType<bool>(config["multiple"]);
            Assert.False((bool)config["multiple"]);
            Assert.IsType<bool>(config["showAlpha"]);
            Assert.True((bool)config["showAlpha"]);
        }

        [Fact]
        public void Quoted_bool_stays_string()
        {
            var config = ParseConfig("label: \"true\"\nother: 'false'");

            Assert.Equal("true", Assert.IsType<string>(config["label"]));
            Assert.Equal("false", Assert.IsType<string>(config["other"]));
        }

        [Fact]
        public void Numbers_become_numbers()
        {
            var config = ParseConfig("max: 10\nstep: 0.5\nmin: -3");

            Assert.Equal(10, Assert.IsType<int>(config["max"]));
            Assert.Equal(0.5m, Assert.IsType<decimal>(config["step"]));
            Assert.Equal(-3, Assert.IsType<int>(config["min"]));
        }

        [Fact]
        public void Nested_values_are_coerced()
        {
            var config = ParseConfig("validationLimit: { min: 0, max: 3 }\nitems: [a, b]");

            var limit = Assert.IsAssignableFrom<IDictionary>(config["validationLimit"]);
            Assert.Equal(0, Assert.IsType<int>(limit["min"]));
            Assert.Equal(3, Assert.IsType<int>(limit["max"]));

            DataTypeCreator.ApplyConfig(config);
            var items = Assert.IsType<List<string>>(config["items"]);
            Assert.Equal(new[] { "a", "b" }, items);
        }

        [Fact]
        public void Numeric_items_list_still_becomes_list_of_strings()
        {
            // Dropdown / checkbox-list items are List<string> in Umbraco. A plain `[10, 20]`
            // used to arrive as strings and must keep doing so, text unchanged.
            var config = ParseConfig("items: [10, 20, true, 1.50]");

            DataTypeCreator.ApplyConfig(config);
            var items = Assert.IsType<List<string>>(config["items"]);
            Assert.Equal(new[] { "10", "20", "true", "1.50" }, items);
        }

        [Fact]
        public void Block_lists_stay_list_of_object_with_typed_values()
        {
            var config = ParseConfig(
                "blocks:\n"
                + "  - contentElementTypeAlias: heroBlock\n"
                + "    forceHideContentEditorInOverlay: false\n"
                + "validationLimit:\n"
                + "  min: 1");

            var blocks = Assert.IsType<List<object>>(config["blocks"]);
            var block = Assert.IsAssignableFrom<IDictionary>(blocks[0]);
            Assert.Equal("heroBlock", block["contentElementTypeAlias"]);
            Assert.Equal(false, block["forceHideContentEditorInOverlay"]);
        }

        [Fact]
        public void Version_like_string_stays_string()
        {
            var config = ParseConfig("version: 1.2.3\ncolour: 1,000\nhex: ff0000");

            Assert.Equal("1.2.3", Assert.IsType<string>(config["version"]));
            Assert.Equal("1,000", Assert.IsType<string>(config["colour"]));
            Assert.Equal("ff0000", Assert.IsType<string>(config["hex"]));
        }

        [Fact]
        public void Plain_null_stays_null()
        {
            var config = ParseConfig("startNode: ~\nother: null");

            Assert.Null(config["startNode"]);
            Assert.Null(config["other"]);
        }

        [Fact]
        public void Content_properties_are_not_coerced()
        {
            // Only data-type config is typed. Content values keep arriving as strings, because
            // ContentCreator.CoerceValue maps "true"/"false" itself.
            File.WriteAllText(_path,
                "content:\n"
                + "  - alias: home\n"
                + "    name: Home\n"
                + "    documentType: page\n"
                + "    properties:\n"
                + "      hideFromNav: true\n"
                + "      count: 5\n");

            var values = new YamlParser().ParseYaml(_path).Umbraco.Content[0].Values;

            Assert.Equal("true", values["hideFromNav"]);
            Assert.Equal("5", values["count"]);
        }

        [Fact]
        public void CoerceConfigScalar_types_plain_nodes_and_leaves_quoted_ones()
        {
            Assert.Equal(false, DataTypeCreator.CoerceConfigScalar(new YamlScalarNode("false")));
            Assert.Equal(7, DataTypeCreator.CoerceConfigScalar(new YamlScalarNode("7")));
            Assert.Equal(2.25m, DataTypeCreator.CoerceConfigScalar(new YamlScalarNode("2.25")));
            Assert.Equal("false", DataTypeCreator.CoerceConfigScalar(
                new YamlScalarNode("false") { Style = ScalarStyle.DoubleQuoted }));
            Assert.Equal("text", DataTypeCreator.CoerceConfigScalar(new YamlScalarNode("text")));
        }

        [Fact]
        public void CoerceConfigScalar_recurses_into_sequences_and_mappings()
        {
            var node = new YamlMappingNode(
                new YamlScalarNode("limits"),
                new YamlMappingNode(new YamlScalarNode("max"), new YamlScalarNode("3")),
                new YamlScalarNode("flags"),
                new YamlSequenceNode(new YamlScalarNode("true"), new YamlScalarNode("x")));

            var result = Assert.IsAssignableFrom<IDictionary>(DataTypeCreator.CoerceConfigScalar(node));
            var limits = Assert.IsAssignableFrom<IDictionary>(result["limits"]);
            Assert.Equal(3, limits["max"]);
            var flags = Assert.IsType<List<object>>(result["flags"]);
            Assert.Equal(true, flags[0]);
            Assert.Equal("x", flags[1]);
        }

        [Fact]
        public void Duplicate_key_under_config_still_parses_the_file()
        {
            // YamlStream rejects duplicate keys, the deserializer keeps the last one. Typing the
            // configs must not turn a file the deserializer accepted into a parse failure.
            var config = ParseConfig("maxNumber: 1\nmaxNumber: 2");

            Assert.Equal("2", config["maxNumber"]?.ToString());
        }

        [Fact]
        public void Duplicate_key_logs_a_warning_and_keeps_configs_untyped()
        {
            File.WriteAllText(_path,
                "dataTypes:\n"
                + "  - alias: picker\n"
                + "    name: Picker\n"
                + "    config:\n"
                + "      multiple: false\n"
                + "      multiple: true\n");
            var logger = new Moq.Mock<Microsoft.Extensions.Logging.ILogger<YamlParser>>();

            var config = new YamlParser(logger.Object).ParseYaml(_path).Umbraco.DataTypes[0].Config;

            Assert.Equal("true", config["multiple"]?.ToString());
            logger.Verify(x => x.Log(
                Microsoft.Extensions.Logging.LogLevel.Warning,
                Moq.It.IsAny<Microsoft.Extensions.Logging.EventId>(),
                Moq.It.Is<Moq.It.IsAnyType>((_, _) => true),
                Moq.It.IsAny<Exception?>(),
                Moq.It.IsAny<Func<Moq.It.IsAnyType, Exception?, string>>()), Moq.Times.Once);
        }

        [Fact]
        public void CoerceConfigScalar_returns_clr_values_unchanged()
        {
            // A CLR string carries no quoting information, so it is never reinterpreted.
            Assert.Equal("false", DataTypeCreator.CoerceConfigScalar("false"));
            Assert.Equal(5, DataTypeCreator.CoerceConfigScalar(5));
        }
    }
}
