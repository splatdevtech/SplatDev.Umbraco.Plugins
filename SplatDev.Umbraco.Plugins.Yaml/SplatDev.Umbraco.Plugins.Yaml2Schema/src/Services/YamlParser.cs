using System;
using System.IO;
using Microsoft.Extensions.Logging;
using YamlDotNet.Core;
using YamlDotNet.RepresentationModel;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Services
{
    public class YamlParser
    {
        private readonly ILogger<YamlParser>? _logger;

        public YamlParser(ILogger<YamlParser>? logger = null)
        {
            _logger = logger;
        }

        public YamlRoot ParseYaml(string filePath)
        {
            if (!File.Exists(filePath))
            {
                throw new FileNotFoundException($"YAML file not found: {filePath}");
            }

            try
            {
                var fileContents = File.ReadAllText(filePath);

                var deserializer = new DeserializerBuilder()
                    .WithNamingConvention(CamelCaseNamingConvention.Instance)
                    .IgnoreUnmatchedProperties()
                    .Build();

                var umbraco = deserializer.Deserialize<UmbracoConfig>(fileContents) ?? new UmbracoConfig();

                try
                {
                    TypeDataTypeConfigs(fileContents, umbraco);
                }
                catch (Exception ex)
                {
                    // The node-tree load is stricter than the deserializer: a duplicate key, which
                    // the deserializer accepted (the last one wins), throws here. Keep the file and
                    // its configs as deserialized, untyped, rather than failing the whole parse.
                    _logger?.LogWarning(ex,
                        "YAML file '{Path}': data-type configs could not be typed ({Message}); they are used as plain values. "
                        + "Check the file for a duplicate key.",
                        filePath, ex.Message);
                }

                return new YamlRoot { Umbraco = umbraco };
            }
            catch (YamlException ex)
            {
                throw new InvalidOperationException(
                    $"Failed to parse YAML file '{filePath}': {ex.Message}",
                    ex
                );
            }
        }

        /// <summary>
        /// Rebuilds each <c>dataTypes[i].config</c> from the YAML node tree so plain scalars reach
        /// Umbraco typed (<c>false</c> as a bool, <c>10</c> as an int) while quoted ones stay
        /// strings. Deserialising to <c>object</c> loses that distinction, and Umbraco reads the
        /// string "false" as truthy. Scoped to data-type config: content, media and member
        /// values keep arriving as strings, as ContentCreator expects.
        /// </summary>
        private static void TypeDataTypeConfigs(string fileContents, UmbracoConfig umbraco)
        {
            if (umbraco.DataTypes == null || umbraco.DataTypes.Count == 0)
                return;

            var stream = new YamlStream();
            stream.Load(new StringReader(fileContents));
            if (stream.Documents.Count == 0
                || stream.Documents[0].RootNode is not YamlMappingNode root
                || !root.Children.TryGetValue(new YamlScalarNode("dataTypes"), out var dataTypesNode)
                || dataTypesNode is not YamlSequenceNode dataTypes)
                return;

            var count = Math.Min(dataTypes.Children.Count, umbraco.DataTypes.Count);
            for (var i = 0; i < count; i++)
            {
                if (umbraco.DataTypes[i] == null
                    || dataTypes.Children[i] is not YamlMappingNode item
                    || !item.Children.TryGetValue(new YamlScalarNode("config"), out var configNode)
                    || configNode is not YamlMappingNode config)
                    continue;

                umbraco.DataTypes[i].Config = DataTypeCreator.BuildConfig(config);
            }
        }
    }
}
