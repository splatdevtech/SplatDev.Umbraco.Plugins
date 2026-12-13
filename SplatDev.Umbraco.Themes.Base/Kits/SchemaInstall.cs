using System.Reflection;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace SplatDev.Umbraco.Themes.Base.Kits;

/// <summary>
/// The schema install shared by <see cref="KitInstaller"/> and Base's own startup handler:
/// extract an embedded YAML, parse it with Yaml2Schema, and run the creators in order.
/// Guards and the kit lock belong to the callers.
/// </summary>
internal static class SchemaInstall
{
    internal const string UmbracoResource = "SplatDev.Umbraco.Themes.Base.Config.umbraco.yml";
    internal const string BrandResource = "SplatDev.Umbraco.Themes.Base.Config.brand.yml";

    private static readonly Lazy<List<YamlDataType>> BaseDataTypesLazy = new(LoadBaseDataTypes);

    /// <summary>
    /// Writes <paramref name="resourceName"/> to <paramref name="targetPath"/> and parses it.
    /// Yaml2Schema's parser reads only files, and the file left behind shows what was installed.
    /// </summary>
    public static async Task<UmbracoConfig> ParseResourceAsync(
        YamlParser parser,
        Assembly assembly,
        string resourceName,
        string targetPath,
        CancellationToken cancellationToken)
    {
        await using (var resource = assembly.GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException(
                $"Embedded resource '{resourceName}' not found in assembly '{assembly.GetName().Name}'."))
        await using (var file = new FileStream(
            targetPath, FileMode.Create, FileAccess.Write, FileShare.None, bufferSize: 4096, useAsync: true))
        {
            await resource.CopyToAsync(file, cancellationToken);
        }

        return parser.ParseYaml(targetPath).Umbraco ?? new UmbracoConfig();
    }

    /// <summary>
    /// Installs everything in <paramref name="schema"/> except content, in dependency order:
    /// languages, data types, document types, templates, template links, block-list links,
    /// dictionary items. Throws on the first failure; the caller decides what that means.
    /// </summary>
    public static void Run(IKitSchemaSteps steps, UmbracoConfig schema, ILogger logger)
    {
        // 1. Languages: add the missing ones only. A site that already has languages already
        //    has a default, and a kit never changes it, updates or removes a language.
        if (schema.Languages?.Count > 0)
        {
            var existing = new HashSet<string>(steps.GetSiteLanguageIsoCodes(), StringComparer.OrdinalIgnoreCase);
            var toAdd = schema.Languages
                .Where(l => !string.IsNullOrWhiteSpace(l.IsoCode) && !l.Remove && !existing.Contains(l.IsoCode))
                .Select(l => new YamlLanguage
                {
                    IsoCode = l.IsoCode,
                    CultureName = l.CultureName,
                    IsMandatory = l.IsMandatory,
                    IsDefault = existing.Count == 0 && l.IsDefault,
                })
                .ToList();
            if (toAdd.Count > 0)
            {
                logger.LogInformation("Adding {Count} language(s).", toAdd.Count);
                steps.CreateLanguages(toAdd);
            }
        }

        // 2. Data types.
        if (schema.DataTypes?.Count > 0)
        {
            logger.LogInformation("Creating {Count} data type(s).", schema.DataTypes.Count);
            steps.CreateDataTypes(schema.DataTypes);
        }

        // 3. Document types. Properties may name a data type by its alias from Base's YAML
        //    (textStringShort, say) without redefining it; the creator maps alias to name only
        //    from the list it is given, so Base's are included after the schema's own.
        if (schema.DocumentTypes?.Count > 0)
        {
            logger.LogInformation("Creating {Count} document type(s).", schema.DocumentTypes.Count);
            var aliasMap = (schema.DataTypes ?? new List<YamlDataType>()).Concat(BaseDataTypesLazy.Value).ToList();
            steps.CreateDocumentTypes(schema.DocumentTypes, aliasMap);
        }

        // 4. Templates. Yaml2Schema skips a template that already exists.
        if (schema.Templates?.Count > 0)
        {
            logger.LogInformation("Creating {Count} template(s).", schema.Templates.Count);
            steps.CreateTemplates(schema.Templates);
        }

        // 5. Link templates to document types now that both sides exist.
        if (schema.DocumentTypes?.Count > 0)
            steps.LinkTemplatesToDocumentTypes(schema.DocumentTypes);

        // 6. Resolve Block List element type references.
        if (schema.DataTypes?.Count > 0)
            steps.LinkBlockListElementTypes(schema.DataTypes);

        // 7. Dictionary items.
        if (schema.DictionaryItems?.Count > 0)
        {
            logger.LogInformation("Creating {Count} dictionary item(s).", schema.DictionaryItems.Count);
            steps.CreateDictionaryItems(schema.DictionaryItems);
        }
    }

    /// <summary>Base's data types (umbraco.yml and brand.yml), read for their alias and name only.</summary>
    private static List<YamlDataType> LoadBaseDataTypes()
    {
        var deserializer = new DeserializerBuilder()
            .WithNamingConvention(CamelCaseNamingConvention.Instance)
            .IgnoreUnmatchedProperties()
            .Build();
        var assembly = typeof(SchemaInstall).Assembly;
        var result = new List<YamlDataType>();
        foreach (var name in new[] { UmbracoResource, BrandResource })
        {
            using var stream = assembly.GetManifestResourceStream(name);
            if (stream is null)
                continue;
            using var reader = new StreamReader(stream);
            var config = deserializer.Deserialize<UmbracoConfig>(reader.ReadToEnd());
            if (config?.DataTypes is not null)
                result.AddRange(config.DataTypes.Select(d => new YamlDataType { Alias = d.Alias, Name = d.Name }));
        }

        return result;
    }
}
