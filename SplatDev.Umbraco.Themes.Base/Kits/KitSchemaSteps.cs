using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using Umbraco.Cms.Core.Services;

namespace SplatDev.Umbraco.Themes.Base.Kits;

/// <summary>
/// The Yaml2Schema creators a schema install calls, behind one seam so the order and
/// arguments can be checked without an Umbraco database.
/// </summary>
public interface IKitSchemaSteps
{
    /// <summary>ISO codes of the languages the site already has.</summary>
    IReadOnlyCollection<string> GetSiteLanguageIsoCodes();

    void CreateLanguages(List<YamlLanguage> languages);

    void CreateDataTypes(List<YamlDataType> dataTypes);

    /// <param name="dataTypes">Used only to map each property's data-type alias to its name.</param>
    void CreateDocumentTypes(List<YamlDocumentType> documentTypes, List<YamlDataType> dataTypes);

    void CreateTemplates(List<YamlTemplate> templates);

    void LinkTemplatesToDocumentTypes(List<YamlDocumentType> documentTypes);

    void LinkBlockListElementTypes(List<YamlDataType> dataTypes);

    void CreateDictionaryItems(List<YamlDictionaryItem> items);

    void CreateContent(List<YamlContent> content);

    /// <summary>Whether a node of the given document type exists at the content root.</summary>
    bool HasRootContentOfType(string contentTypeAlias);
}

/// <summary>Delegates each step to the Yaml2Schema creator that performs it.</summary>
internal sealed class YamlKitSchemaSteps : IKitSchemaSteps
{
    private readonly LanguageCreator _languages;
    private readonly DataTypeCreator _dataTypes;
    private readonly DocumentTypeCreator _documentTypes;
    private readonly TemplateCreator _templates;
    private readonly DictionaryCreator _dictionary;
    private readonly ContentCreator _content;
    private readonly ILanguageService _languageService;
    private readonly IContentService _contentService;

    public YamlKitSchemaSteps(
        LanguageCreator languages,
        DataTypeCreator dataTypes,
        DocumentTypeCreator documentTypes,
        TemplateCreator templates,
        DictionaryCreator dictionary,
        ContentCreator content,
        ILanguageService languageService,
        IContentService contentService)
    {
        _languages = languages;
        _dataTypes = dataTypes;
        _documentTypes = documentTypes;
        _templates = templates;
        _dictionary = dictionary;
        _content = content;
        _languageService = languageService;
        _contentService = contentService;
    }

    public IReadOnlyCollection<string> GetSiteLanguageIsoCodes() =>
        _languageService.GetAllAsync().GetAwaiter().GetResult().Select(l => l.IsoCode).ToArray();

    public void CreateLanguages(List<YamlLanguage> languages) => _languages.CreateLanguages(languages);

    public void CreateDataTypes(List<YamlDataType> dataTypes) => _dataTypes.CreateDataTypes(dataTypes);

    public void CreateDocumentTypes(List<YamlDocumentType> documentTypes, List<YamlDataType> dataTypes) =>
        _documentTypes.CreateDocumentTypes(documentTypes, dataTypes);

    public void CreateTemplates(List<YamlTemplate> templates) => _templates.CreateTemplates(templates);

    public void LinkTemplatesToDocumentTypes(List<YamlDocumentType> documentTypes) =>
        _documentTypes.LinkTemplatesToDocumentTypes(documentTypes);

    public void LinkBlockListElementTypes(List<YamlDataType> dataTypes) =>
        _dataTypes.LinkBlockListElementTypes(dataTypes);

    public void CreateDictionaryItems(List<YamlDictionaryItem> items) => _dictionary.CreateDictionaryItems(items);

    public void CreateContent(List<YamlContent> content) => _content.CreateContent(content);

    public bool HasRootContentOfType(string contentTypeAlias) =>
        _contentService.GetRootContent().Any(c =>
            string.Equals(c.ContentType.Alias, contentTypeAlias, StringComparison.OrdinalIgnoreCase));
}
