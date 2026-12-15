using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Services
{
    /// <summary>The stored shape of a Block List or Single Block value.</summary>
    public enum BlockValueFormat
    {
        /// <summary>
        /// The Umbraco 13 shape: <c>contentUdi</c> layout items, element UDIs, and each property
        /// written inline on the content item. Umbraco 13 reads only this.
        /// </summary>
        Legacy,

        /// <summary>
        /// The Umbraco 15+ shape: <c>contentKey</c> layout items, a <c>values</c> list per item, and
        /// an <c>expose</c> list. Umbraco 17 hides a block that is not exposed.
        /// </summary>
        Current,
    }

    /// <summary>One property value of a block, already coerced for its property editor.</summary>
    public sealed record BlockPropertyInput(string Alias, object? Value, string? EditorAlias);

    /// <summary>One block: its element type and its property values.</summary>
    public sealed record BlockItemInput(Guid ContentTypeKey, IReadOnlyList<BlockPropertyInput> Values);

    /// <summary>
    /// Builds Block List and Single Block values. Pure: the format and the key source are
    /// parameters, so both shapes are built (and tested) on any target framework. The Current
    /// shape mirrors what Umbraco 17's <c>BlockListValue</c> and <c>SingleBlockValue</c> serialize
    /// to through Umbraco's own JSON serializer; a test pins it against those models.
    /// </summary>
    public static class BlockValueBuilder
    {
        public const string BlockListAlias = "Umbraco.BlockList";
        public const string SingleBlockAlias = "Umbraco.SingleBlock";

        public static Dictionary<string, object?> BuildList(
            IEnumerable<BlockItemInput> items, BlockValueFormat format, Func<Guid> newKey) =>
            Build(items.ToList(), BlockListAlias, format, newKey, singleLayoutObject: false);

        public static Dictionary<string, object?> BuildSingle(
            BlockItemInput item, BlockValueFormat format, Func<Guid> newKey) =>
            // Umbraco 17 writes even a single block's layout as an array; the legacy writer used an object.
            Build(new List<BlockItemInput> { item }, SingleBlockAlias, format, newKey,
                singleLayoutObject: format == BlockValueFormat.Legacy);

        public static string ToJson(Dictionary<string, object?> value) => JsonSerializer.Serialize(value);

        private static Dictionary<string, object?> Build(
            List<BlockItemInput> items, string editorAlias, BlockValueFormat format, Func<Guid> newKey, bool singleLayoutObject)
        {
            var layout = new List<Dictionary<string, object?>>();
            var contentData = new List<Dictionary<string, object?>>();
            var expose = new List<Dictionary<string, object?>>();

            foreach (var item in items)
            {
                var key = newKey();
                if (format == BlockValueFormat.Legacy)
                {
                    var udi = $"umb://element/{key:N}";
                    layout.Add(new Dictionary<string, object?> { ["contentUdi"] = udi });
                    var entry = new Dictionary<string, object?>
                    {
                        ["contentTypeKey"] = item.ContentTypeKey.ToString(),
                        ["udi"] = udi,
                    };
                    foreach (var value in item.Values)
                        entry[value.Alias] = value.Value;
                    contentData.Add(entry);
                }
                else
                {
                    layout.Add(new Dictionary<string, object?>
                    {
                        ["contentUdi"] = null,
                        ["settingsUdi"] = null,
                        ["contentKey"] = key,
                        ["settingsKey"] = null,
                    });
                    contentData.Add(new Dictionary<string, object?>
                    {
                        ["contentTypeKey"] = item.ContentTypeKey,
                        ["key"] = key,
                        ["values"] = item.Values.Select(v => new Dictionary<string, object?>
                        {
                            ["editorAlias"] = v.EditorAlias,
                            ["culture"] = null,
                            ["segment"] = null,
                            ["alias"] = v.Alias,
                            ["value"] = v.Value,
                        }).ToList(),
                    });
                    expose.Add(new Dictionary<string, object?>
                    {
                        ["contentKey"] = key,
                        ["culture"] = null,
                        ["segment"] = null,
                    });
                }
            }

            object layoutValue = singleLayoutObject && layout.Count == 1 ? layout[0] : layout;
            var result = new Dictionary<string, object?>
            {
                ["contentData"] = contentData,
                ["settingsData"] = new List<object>(),
            };
            if (format == BlockValueFormat.Current)
                result["expose"] = expose;
            result["layout"] = new Dictionary<string, object?> { [editorAlias] = layoutValue };
            return result;
        }
    }
}
