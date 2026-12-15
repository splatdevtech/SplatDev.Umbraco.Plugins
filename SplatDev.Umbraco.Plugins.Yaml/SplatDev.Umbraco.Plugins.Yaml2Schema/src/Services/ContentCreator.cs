using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;
#if NET10_0_OR_GREATER
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Infrastructure.Serialization;
#endif
using Umbraco.Extensions;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Services
{
    public class ContentCreator
    {
        private readonly IContentService _contentService;
        private readonly IContentTypeService _contentTypeService;
        private readonly IMediaService _mediaService;
        private readonly ILogger<ContentCreator>? _logger;
#if NET10_0_OR_GREATER
        private readonly ILanguageService? _languageService;
#else
        private readonly ILocalizationService? _languageService;
#endif

#if NET10_0_OR_GREATER
        private readonly IJsonSerializer _jsonSerializer;

        /// <summary>Umbraco 17 reads only the current block format; it hides blocks that are not exposed.</summary>
        private const BlockValueFormat BlockFormat = BlockValueFormat.Current;
#else
        /// <summary>Umbraco 13 reads only the legacy block format.</summary>
        private const BlockValueFormat BlockFormat = BlockValueFormat.Legacy;
#endif

        /// <summary>Returned by <see cref="CoerceValue"/> when nothing is to be written now.</summary>
        private static readonly object NoValue = new();

        /// <summary>Site language ISO codes keyed case-insensitively; loaded on first use per run.</summary>
        private Dictionary<string, string>? _siteCultures;

        /// <summary>The site's default language, loaded on first use per run; empty when unknown.</summary>
        private string? _defaultCulture;

        /// <summary>YAML <c>alias:</c> → key of the node created or updated for it, this run.</summary>
        private readonly Dictionary<string, Guid> _aliasKeys = new(StringComparer.OrdinalIgnoreCase);

        /// <summary>Links to other nodes, written once every node of the run exists.</summary>
        private readonly List<PendingLink> _pendingLinks = new();

        private sealed record PendingLink(
            IContent Owner, string PropertyAlias, string? Culture, string TargetAlias, string? Title, string? Target);

        /// <summary>The node and culture a top-level value is being written for.</summary>
        private sealed record ValueOwner(IContent Content, string? Culture);

        public ContentCreator(
            IContentService contentService,
            IContentTypeService contentTypeService,
            IMediaService mediaService,
            ILogger<ContentCreator>? logger = null,
#if NET10_0_OR_GREATER
            ILanguageService? languageService = null,
            IJsonSerializer? jsonSerializer = null)
#else
            ILocalizationService? languageService = null)
#endif
        {
            _contentService = contentService ?? throw new ArgumentNullException(nameof(contentService));
            _contentTypeService = contentTypeService ?? throw new ArgumentNullException(nameof(contentTypeService));
            _mediaService = mediaService ?? throw new ArgumentNullException(nameof(mediaService));
            _logger = logger;
            _languageService = languageService;
#if NET10_0_OR_GREATER
            _jsonSerializer = jsonSerializer ?? new SystemTextJsonSerializer(new DefaultJsonSerializerEncoderFactory());
#endif
        }

        public void CreateContent(List<YamlContent> contentList, int? parentId = null)
        {
            // Languages may have been created earlier in this run; re-read them per top-level call.
            // Links and aliases start empty too: a previous call that failed part-way (and was
            // rolled back by its caller) must not leave links pointing at nodes that no longer exist.
            if (!parentId.HasValue)
            {
                _siteCultures = null;
                _defaultCulture = null;
                _aliasKeys.Clear();
                _pendingLinks.Clear();
            }

            foreach (var yamlContent in contentList)
            {
                try
                {
                    // [UPDATE] — update if exists, skip if not found
                    if (yamlContent.Update)
                    {
                        var candidates = parentId.HasValue
                            ? _contentService.GetPagedChildren(parentId.Value, 0, int.MaxValue, out _).ToList()
                            : _contentService.GetRootContent().ToList();

                        var toUpdate = candidates.FirstOrDefault(c => c.Name == yamlContent.Name);
                        if (toUpdate != null)
                        {
                            // Restore missing template — content created before v1.0.28 may have TemplateId = null
                            if (!toUpdate.TemplateId.HasValue || toUpdate.TemplateId.Value == 0)
                            {
                                var ct = _contentTypeService.Get(toUpdate.ContentType.Alias);
                                if (ct != null && ct.DefaultTemplateId > 0)
                                    toUpdate.TemplateId = ct.DefaultTemplateId;
                            }

                            var updateCultures = ResolveCultures(
                                yamlContent, toUpdate.ContentType?.Variations.VariesByCulture() ?? false);
                            SetValues(toUpdate, yamlContent, updateCultures);

                            toUpdate.SortOrder = yamlContent.SortOrder;
                            _contentService.Save(toUpdate, null, null);
                            RememberAlias(yamlContent, toUpdate);

                            if (yamlContent.Published)
                                Publish(toUpdate, yamlContent, updateCultures);

                            _logger?.LogInformation("Content '{Name}' updated.", yamlContent.Name);

                            if (yamlContent.Children?.Any() == true)
                                CreateContent(yamlContent.Children, toUpdate.Id);
                        }
                        else
                        {
                            _logger?.LogInformation("Content '{Name}' not found. Skipping update.", yamlContent.Name);
                        }
                        continue;
                    }

                    // [REMOVE] — delete matching content node if flagged
                    if (yamlContent.Remove)
                    {
                        var candidates = parentId.HasValue
                            ? _contentService.GetPagedChildren(parentId.Value, 0, int.MaxValue, out _).ToList()
                            : _contentService.GetRootContent().ToList();

                        var toDelete = candidates.FirstOrDefault(c => c.Name == yamlContent.Name);
                        if (toDelete != null)
                        {
                            _contentService.Delete(toDelete, Constants.Security.SuperUserId);
                            _logger?.LogInformation("Content '{Name}' removed.", yamlContent.Name);
                        }
                        else
                        {
                            _logger?.LogDebug("Content '{Name}' not found for removal. Skipping.", yamlContent.Name);
                        }
                        // Deletion cascades in Umbraco — no need to recurse into children
                        continue;
                    }

                    var contentType = _contentTypeService.Get(yamlContent.Type);
                    if (contentType == null)
                    {
                        _logger?.LogError("DocumentType not found: {Type}", yamlContent.Type);
                        continue;
                    }

                    var cultures = ResolveCultures(yamlContent, contentType.VariesByCulture());
                    var nodeName = yamlContent.Name
                        ?? cultures?.Select(c => c.Culture.Name).FirstOrDefault(n => !string.IsNullOrEmpty(n));

                    var content = _contentService.Create(nodeName, parentId ?? -1, contentType.Alias, Constants.Security.SuperUserId);

                    // IContentService.Create does not auto-assign the document type's default template.
                    // Explicitly set it so the content node is renderable immediately after creation.
                    if (contentType.DefaultTemplateId > 0)
                        content.TemplateId = contentType.DefaultTemplateId;

                    // Set property values (invariant, then per culture)
                    SetValues(content, yamlContent, cultures);

                    content.SortOrder = yamlContent.SortOrder;

                    _contentService.Save(content, null, null);
                    RememberAlias(yamlContent, content);

                    if (yamlContent.Published)
                        Publish(content, yamlContent, cultures);

                    _logger?.LogInformation("Created Content: {Alias}", yamlContent.Alias);

                    // Recursively create children
                    if (yamlContent.Children?.Any() == true)
                    {
                        CreateContent(yamlContent.Children, content.Id);
                    }
                }
                catch (Exception ex)
                {
                    _logger?.LogError(ex, "Error creating content {Alias}", yamlContent.Alias);
                    throw;
                }
            }

            // Every node of the run now exists, so links to them can be written.
            if (!parentId.HasValue)
                WritePendingLinks();
        }

        private void RememberAlias(YamlContent yaml, IContent content)
        {
            if (!string.IsNullOrWhiteSpace(yaml.Alias))
                _aliasKeys[yaml.Alias] = content.Key;
        }

        // ── Links to other nodes ──────────────────────────────────────────────────────

        /// <summary>
        /// Writes each <c>{ content: alias }</c> link queued during the run, then saves each node
        /// that got one and re-publishes exactly the cultures it had published (on Umbraco 17
        /// <c>Publish</c> does not save). An alias no node of the run had is warned about and the
        /// property is not written (empty on a new page, unchanged on an existing one).
        /// </summary>
        private void WritePendingLinks()
        {
            if (_pendingLinks.Count == 0)
                return;

            foreach (var group in _pendingLinks.GroupBy(p => p.Owner))
            {
                var content = group.Key;
                var written = 0;
                foreach (var link in group)
                {
                    if (!_aliasKeys.TryGetValue(link.TargetAlias, out var key))
                    {
                        _logger?.LogWarning(
                            "Content '{Name}': property '{Alias}' links to content alias '{Target}', which this file did not create or update. The link is not written: a new page has no value, and an existing page keeps the value it had.",
                            content.Name, link.PropertyAlias, link.TargetAlias);
                        continue;
                    }

                    content.SetValue(link.PropertyAlias, BuildDocumentLink(key, link.Title, link.Target), link.Culture);
                    written++;
                }

                if (written == 0)
                    continue;

                var publishedCultures = content.PublishedCultures?.ToArray() ?? Array.Empty<string>();
                var varies = content.ContentType?.Variations.VariesByCulture() ?? publishedCultures.Length > 0;

                _contentService.Save(content, null, null);

                if (varies && publishedCultures.Length > 0)
                {
#if NET10_0_OR_GREATER
                    LogPublishFailure(_contentService.Publish(content, publishedCultures, Constants.Security.SuperUserId),
                        content.Name, string.Join(",", publishedCultures));
#else
                    LogPublishFailure(_contentService.SaveAndPublish(content, publishedCultures, Constants.Security.SuperUserId),
                        content.Name, string.Join(",", publishedCultures));
#endif
                }
                else if (!varies && content.Published)
                {
#if NET10_0_OR_GREATER
                    LogPublishFailure(_contentService.Publish(content, Array.Empty<string>(), Constants.Security.SuperUserId),
                        content.Name, null);
#else
                    LogPublishFailure(_contentService.SaveAndPublish(content, userId: Constants.Security.SuperUserId),
                        content.Name, null);
#endif
                }
            }

            _pendingLinks.Clear();
        }

        /// <summary>
        /// The stored Multi URL Picker value for a link to a document: a <c>udi</c>, no <c>url</c>,
        /// which is what Umbraco's own editor saves and what its value converter resolves to the
        /// target's URL in the page's culture.
        /// </summary>
        private string BuildDocumentLink(Guid key, string? title, string? target)
        {
#if NET10_0_OR_GREATER
            return _jsonSerializer.Serialize(new[]
            {
                new MultiUrlPickerValueEditor.LinkDto
                {
                    Name = title ?? "",
                    Target = target ?? "",
                    Udi = new GuidUdi(Constants.UdiEntityType.Document, key),
                    Url = null,
                    QueryString = "",
                },
            });
#else
            var link = new Dictionary<string, object?>
            {
                ["name"]        = title ?? "",
                ["target"]      = target ?? "",
                ["udi"]         = Udi.Create(Constants.UdiEntityType.Document, key).ToString(),
                ["url"]         = null,
                ["queryString"] = ""
            };
            return JsonSerializer.Serialize(new[] { link });
#endif
        }
        // ── Culture variation ─────────────────────────────────────────────────────────

        /// <summary>
        /// The <c>cultures:</c> entries to apply, each paired with the site's own ISO code, or
        /// <c>null</c> when the node is invariant (no <c>cultures:</c>, or a type that does not
        /// vary — which is warned about). Cultures that are not site languages are skipped with
        /// a warning.
        /// </summary>
        private List<(string Iso, YamlContentCulture Culture)>? ResolveCultures(YamlContent yaml, bool typeVaries)
        {
            if (yaml.Cultures == null || yaml.Cultures.Count == 0)
            {
                // A culture-variant node needs a name in at least one culture, or Umbraco will not
                // save it. With no cultures: block, name it (and publish it) in the default language.
                if (!typeVaries)
                    return null;
                var defaultIso = GetDefaultCulture();
                if (string.IsNullOrEmpty(defaultIso))
                    return null;
                return new List<(string, YamlContentCulture)>
                {
                    (defaultIso, new YamlContentCulture { Name = yaml.Name, IsPublished = true }),
                };
            }

            if (!typeVaries)
            {
                _logger?.LogWarning(
                    "Content '{Name}' lists cultures, but its document type '{Type}' does not vary by culture. Cultures ignored.",
                    yaml.Name, yaml.Type);
                return null;
            }

            var siteCultures = GetSiteCultures();
            var resolved = new List<(string, YamlContentCulture)>();
            foreach (var entry in yaml.Cultures)
            {
                if (entry.Value == null || string.IsNullOrWhiteSpace(entry.Key))
                    continue;

                string iso;
                if (siteCultures == null)
                {
                    iso = entry.Key; // no language service to check against: trust the YAML
                }
                else if (!siteCultures.TryGetValue(entry.Key, out iso!))
                {
                    _logger?.LogWarning(
                        "Content '{Name}': culture '{Culture}' is not a language on this site. Skipped.",
                        yaml.Name, entry.Key);
                    continue;
                }
                resolved.Add((iso, entry.Value));
            }
            return resolved;
        }

        private string? GetDefaultCulture()
        {
            if (_defaultCulture != null || _languageService == null)
                return _defaultCulture;

#if NET10_0_OR_GREATER
            var iso = _languageService.GetDefaultIsoCodeAsync().GetAwaiter().GetResult();
#else
            var iso = _languageService.GetDefaultLanguageIsoCode();
#endif
            var siteCultures = GetSiteCultures();
            if (!string.IsNullOrEmpty(iso) && siteCultures != null && siteCultures.TryGetValue(iso, out var siteIso))
                iso = siteIso;
            _defaultCulture = iso ?? string.Empty;
            return _defaultCulture;
        }

        private Dictionary<string, string>? GetSiteCultures()
        {
            if (_siteCultures != null || _languageService == null)
                return _siteCultures;

#if NET10_0_OR_GREATER
            var languages = _languageService.GetAllAsync().GetAwaiter().GetResult();
#else
            var languages = _languageService.GetAllLanguages();
#endif
            _siteCultures = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var language in languages ?? Enumerable.Empty<ILanguage>())
            {
                if (!string.IsNullOrEmpty(language.IsoCode))
                    _siteCultures.TryAdd(language.IsoCode, language.IsoCode);
            }
            return _siteCultures;
        }

        /// <summary>
        /// Writes the top-level properties, then each culture's name and values. With
        /// <paramref name="cultures"/> null this is exactly the pre-1.3.0 behaviour.
        /// </summary>
        private void SetValues(IContent content, YamlContent yaml, List<(string Iso, YamlContentCulture Culture)>? cultures)
        {
            foreach (var kvp in yaml.Values)
            {
                var prop = content.Properties.FirstOrDefault(p => p.Alias == kvp.Key);
                if (prop == null)
                    continue;

                // Setting a culture-varying property without a culture throws in Umbraco, and the
                // throw would abort the whole list. Whether or not there is a cultures: block.
                if (prop.PropertyType.VariesByCulture())
                {
                    _logger?.LogWarning(
                        "Content '{Name}': property '{Alias}' varies by culture, so its value belongs under cultures:, not the top-level properties. Skipped.",
                        yaml.Name, kvp.Key);
                    continue;
                }

                var value = CoerceValue(kvp.Value, prop.PropertyType, new ValueOwner(content, null));
                if (!ReferenceEquals(value, NoValue))
                    content.SetValue(kvp.Key, value);
            }

            if (cultures == null)
                return;

            foreach (var (iso, culture) in cultures)
            {
                content.SetCultureName(string.IsNullOrEmpty(culture.Name) ? yaml.Name : culture.Name, iso);

                foreach (var kvp in culture.Properties ?? new Dictionary<string, object>())
                {
                    var prop = content.Properties.FirstOrDefault(p => p.Alias == kvp.Key);
                    if (prop == null)
                        continue;

                    if (!prop.PropertyType.VariesByCulture())
                    {
                        _logger?.LogWarning(
                            "Content '{Name}': property '{Alias}' does not vary by culture; its '{Culture}' value is ignored. Put it in the top-level properties.",
                            yaml.Name, kvp.Key, iso);
                        continue;
                    }

                    var value = CoerceValue(kvp.Value, prop.PropertyType, new ValueOwner(content, iso));
                    if (!ReferenceEquals(value, NoValue))
                        content.SetValue(kvp.Key, value, iso);
                }
            }
        }

        /// <summary>
        /// Publishes a saved node. Invariant content publishes as before; culture-variant content
        /// publishes the cultures whose <c>isPublished</c> is not false. On Umbraco 17
        /// <c>Publish</c> does not save, so the caller has already saved.
        /// </summary>
        private void Publish(IContent content, YamlContent yaml, List<(string Iso, YamlContentCulture Culture)>? cultures)
        {
            if (cultures == null)
            {
#if NET10_0_OR_GREATER
                var result = _contentService.Publish(content, Array.Empty<string>(), Constants.Security.SuperUserId);
#else
                var result = _contentService.SaveAndPublish(content, userId: Constants.Security.SuperUserId);
#endif
                LogPublishFailure(result, yaml.Name, null);
                return;
            }

            var toPublish = cultures.Where(c => c.Culture.IsPublished).Select(c => c.Iso).ToArray();
            if (toPublish.Length == 0)
            {
                _logger?.LogInformation("Content '{Name}': no culture is marked for publishing. Saved only.", yaml.Name);
                return;
            }

#if NET10_0_OR_GREATER
            var cultureResult = _contentService.Publish(content, toPublish, Constants.Security.SuperUserId);
            LogPublishFailure(cultureResult, yaml.Name, string.Join(",", toPublish));
#else
            foreach (var iso in toPublish)
            {
                var cultureResult = _contentService.SaveAndPublish(content, iso, Constants.Security.SuperUserId);
                LogPublishFailure(cultureResult, yaml.Name, iso);
            }
#endif
        }

        private void LogPublishFailure(PublishResult? result, string? name, string? cultures)
        {
            if (result is { Success: false })
            {
                _logger?.LogWarning(
                    "Content '{Name}' was saved but not published ({Cultures}): {Result}.",
                    name, cultures ?? "invariant", result.Result);
            }
        }

        /// <summary>
        /// Converts YAML-deserialized values to the type expected by the Umbraco property editor:
        /// <list type="bullet">
        ///   <item>String "true"/"false" → 1/0 for Integer storage (e.g. Umbraco.TrueFalse).</item>
        ///   <item>Numeric strings → int/decimal for Integer/Decimal storage.</item>
        ///   <item>A list whose items are mappings with a <c>$type</c> key → Block List JSON string.</item>
        ///   <item>Any other complex value (list or mapping) stored as Ntext → serialized to JSON string.</item>
        /// </list>
        /// </summary>
        /// <param name="owner">
        /// The node and culture the value is written to; null for a value inside a block, where
        /// links to other nodes are not resolved.
        /// </param>
        /// <returns>The value to store, or <see cref="NoValue"/> to write nothing now.</returns>
        private object CoerceValue(object value, IPropertyType propertyType, ValueOwner? owner)
        {
            // ── MultiUrlPicker: link to another node of this file by its YAML alias ──
            // YAML:
            //   myUrlProp:
            //     content: contactPage      # the target's alias: in this file
            //     title: "Get in touch"
            //     target: "_blank"          # optional
            if (value is IDictionary contentLinkDict
                && propertyType.PropertyEditorAlias == "Umbraco.MultiUrlPicker")
            {
                var d = NormaliseDictKeys(contentLinkDict);
                if (d != null && d.TryGetValue("content", out var rawTarget) && rawTarget != null
                    && !string.IsNullOrWhiteSpace(rawTarget.ToString()))
                {
                    d.TryGetValue("title", out var rawLinkTitle);
                    d.TryGetValue("name", out var rawLinkName);
                    d.TryGetValue("target", out var rawLinkTarget);
                    if (owner == null)
                    {
                        _logger?.LogWarning(
                            "Property '{Alias}' inside a block links to content alias '{Target}'. Links to other nodes are resolved only on page properties, not inside blocks; the value is left out.",
                            propertyType.Alias, rawTarget);
                        return NoValue;
                    }

                    _pendingLinks.Add(new PendingLink(
                        owner.Content, propertyType.Alias, owner.Culture, rawTarget.ToString()!,
                        (rawLinkTitle ?? rawLinkName)?.ToString(), rawLinkTarget?.ToString()));
                    return NoValue;
                }
            }

            // ── MultiUrlPicker: mapping with url + optional title/name ───────────────
            // YAML:
            //   myUrlProp:
            //     url: "/parceiros"
            //     title: "Visit Partners"   # saved as the link name
            //     target: "_blank"          # optional
            if (value is IDictionary urlDict
                && propertyType.PropertyEditorAlias == "Umbraco.MultiUrlPicker")
            {
                var d = NormaliseDictKeys(urlDict);
                if (d != null && d.TryGetValue("url", out var rawUrl) && rawUrl != null)
                {
                    d.TryGetValue("title", out var rawTitle);
                    d.TryGetValue("name", out var rawName);
                    d.TryGetValue("target", out var rawTarget);
                    var link = new Dictionary<string, object?>
                    {
                        ["name"]        = (rawTitle ?? rawName)?.ToString() ?? "",
                        ["target"]      = rawTarget?.ToString() ?? "",
                        ["udi"]         = null,
                        ["url"]         = rawUrl.ToString()!,
                        ["queryString"] = ""
                    };
                    return JsonSerializer.Serialize(new[] { link });
                }
            }

            // ── Flexible Dropdown: plain string → JSON array ─────────────────────────
            // Umbraco.DropDown.Flexible stores its value as a JSON array ["selectedValue"].
            // Seeding a plain string like "Commerce" must be wrapped to avoid a JsonException
            // on read ("'C' is an invalid start of a value").
            if (value is string dropVal
                && propertyType.PropertyEditorAlias == "Umbraco.DropDown.Flexible"
                && !dropVal.TrimStart().StartsWith('['))
            {
                return JsonSerializer.Serialize(new[] { dropVal });
            }

            // ── MediaPicker3: media name string → JSON reference ─────────────────────
            // YAML:
            //   heroImage: "RISIN – Home Hero"   # looks up media by name, creates picker JSON
            if (value is string mediaName
                && propertyType.PropertyEditorAlias == "Umbraco.MediaPicker3")
            {
                var media = _mediaService.GetPagedDescendants(-1, 0, int.MaxValue, out _)
                    .FirstOrDefault(m => string.Equals(m.Name, mediaName, StringComparison.OrdinalIgnoreCase));
                if (media != null)
                {
                    var pickerEntry = new Dictionary<string, object?>
                    {
                        ["key"]        = Guid.NewGuid().ToString(),
                        ["mediaKey"]   = media.Key.ToString(),
                        ["crops"]      = Array.Empty<object>(),
                        ["focalPoint"] = null
                    };
                    return JsonSerializer.Serialize(new[] { pickerEntry });
                }
                _logger?.LogWarning("Media item '{Name}' not found for MediaPicker3 property '{Alias}'. Leaving value as-is.", mediaName, propertyType.Alias);
                return value;
            }

            // ── Scalar string coercion ────────────────────────────────────────────────
            if (value is string strVal)
            {
                // MultiUrlPicker: wrap a plain URL string in the JSON array format Umbraco expects.
                // Seed values like "/my-page" are stored as [{"url":"/my-page",...}] by the editor.
                // Skip if the value already looks like JSON (starts with '[') to avoid double-encoding.
                if (!string.IsNullOrWhiteSpace(strVal)
                    && propertyType.PropertyEditorAlias == "Umbraco.MultiUrlPicker"
                    && !strVal.TrimStart().StartsWith('['))
                {
                    var link = new Dictionary<string, object?>
                    {
                        ["name"]        = "",
                        ["target"]      = "",
                        ["udi"]         = null,
                        ["url"]         = strVal,
                        ["queryString"] = ""
                    };
                    return JsonSerializer.Serialize(new[] { link });
                }

                return propertyType.ValueStorageType switch
                {
                    ValueStorageType.Integer => strVal.ToLowerInvariant() switch
                    {
                        "true"  => (object)1,
                        "false" => (object)0,
                        _       => int.TryParse(strVal, out var i) ? (object)i : value
                    },
                    ValueStorageType.Decimal => decimal.TryParse(
                        strVal,
                        System.Globalization.NumberStyles.Any,
                        System.Globalization.CultureInfo.InvariantCulture,
                        out var d) ? (object)d : value,
                    _ => value
                };
            }

            // ── Single Block: a mapping with $type key ────────────────────────────────
            // YAML:
            //   myBlockProp:
            //     $type: myElementTypeAlias
            //     title: "Block title"
            //     text:  "Block text"
            if (value is IDictionary singleBlockDict
                && propertyType.ValueStorageType == ValueStorageType.Ntext)
            {
                var normSingle = NormaliseDictKeys(singleBlockDict);
                if (normSingle != null && normSingle.ContainsKey("$type"))
                    return BuildSingleBlockJson(normSingle);
            }

            // ── MultipleTextstring: list of strings joined with newline ───────────────
            // Umbraco.MultipleTextstring stores its value as \n-delimited plain text, not JSON.
            // YAML:
            //   myProp:
            //     - "First item"
            //     - "Second item"
            if (value is List<object> textItems
                && propertyType.PropertyEditorAlias == "Umbraco.MultipleTextstring")
            {
                return string.Join("\n", textItems.Select(i => i?.ToString() ?? ""));
            }

            // ── Block List: list of mappings with $type key ───────────────────────────
            // YAML:
            //   myBlockProp:
            //     - $type: myElementTypeAlias
            //       title: "Block 1 title"
            //       text:  "Block 1 text"
            if (value is List<object> blockItems
                && blockItems.Count > 0
                && IsBlockListItems(blockItems)
                && propertyType.ValueStorageType == ValueStorageType.Ntext)
            {
                return BuildBlockListJson(blockItems);
            }

            // ── Generic complex value (list or mapping) stored as Ntext → JSON string ─
            if (propertyType.ValueStorageType == ValueStorageType.Ntext
                && value is not string
                && (value is IList || value is IDictionary))
            {
                return JsonSerializer.Serialize(NormaliseForJson(value));
            }

            return value;
        }

        // ── Block List helpers ────────────────────────────────────────────────────────

        private static bool IsBlockListItems(List<object> list) =>
            list.Any(item =>
            {
                if (item is IDictionary d)
                {
                    foreach (var key in d.Keys)
                        if (key?.ToString() == "$type") return true;
                }
                return false;
            });

        /// <summary>
        /// Builds the Umbraco Block List JSON value from a list of YAML block items.
        /// Each item must be a mapping with a <c>$type</c> key whose value is the element
        /// document-type alias. All other keys become property values on the block, coerced
        /// against the element type's property types like any page value.
        /// </summary>
        private string BuildBlockListJson(List<object> items)
        {
            var blocks = new List<BlockItemInput>();
            foreach (var raw in items)
            {
                var dict = NormaliseDictKeys(raw as IDictionary);
                if (dict == null) continue;
                var block = ToBlockItem(dict, "Block list");
                if (block != null)
                    blocks.Add(block);
            }

            return BlockValueBuilder.ToJson(BlockValueBuilder.BuildList(blocks, BlockFormat, Guid.NewGuid));
        }

        /// <summary>
        /// Builds the Umbraco Single Block JSON value from a YAML mapping with a <c>$type</c> key.
        /// </summary>
        private string BuildSingleBlockJson(Dictionary<string, object> item)
        {
            var block = ToBlockItem(item, "Single block");
            if (block == null)
                return JsonSerializer.Serialize(NormaliseForJson(item));

            return BlockValueBuilder.ToJson(BlockValueBuilder.BuildSingle(block, BlockFormat, Guid.NewGuid));
        }

        /// <summary>
        /// One YAML block mapping as a block: its element type's key and each value coerced for
        /// the element property it names. Null when the element type does not exist.
        /// </summary>
        private BlockItemInput? ToBlockItem(Dictionary<string, object> dict, string kind)
        {
            if (!dict.TryGetValue("$type", out var rawAlias) || rawAlias == null)
                return null;

            var alias = rawAlias.ToString()!;
            var contentType = _contentTypeService.Get(alias);
            if (contentType == null)
            {
                _logger?.LogWarning("{Kind} element type '{Alias}' not found. Block skipped.", kind, alias);
                return null;
            }

            var propertyTypes = (contentType.CompositionPropertyTypes ?? Enumerable.Empty<IPropertyType>())
                .Where(p => !string.IsNullOrEmpty(p.Alias))
                .GroupBy(p => p.Alias, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

            var values = new List<BlockPropertyInput>();
            foreach (var kvp in dict)
            {
                if (kvp.Key == "$type") continue;
                if (!propertyTypes.TryGetValue(kvp.Key, out var propertyType))
                {
                    _logger?.LogWarning(
                        "{Kind} element type '{Type}' has no property '{Alias}'. Value skipped.", kind, alias, kvp.Key);
                    continue;
                }

                var value = kvp.Value == null ? null : CoerceValue(kvp.Value, propertyType, owner: null);
                if (ReferenceEquals(value, NoValue))
                    continue;
                values.Add(new BlockPropertyInput(propertyType.Alias, value, propertyType.PropertyEditorAlias));
            }

            return new BlockItemInput(contentType.Key, values);
        }

        // ── Generic JSON helpers ──────────────────────────────────────────────────────

        /// <summary>
        /// Recursively converts YamlDotNet's <c>Dictionary&lt;object,object&gt;</c> and nested
        /// collections to JSON-serialisable equivalents with string keys.
        /// </summary>
        private static object NormaliseForJson(object value) =>
            value switch
            {
                IDictionary dict => NormaliseDictKeys(dict)!
                    .ToDictionary(kvp => kvp.Key, kvp => NormaliseForJson(kvp.Value!)),
                IList list when value is not string => list.Cast<object?>()
                    .Select(item => item == null ? (object?)null : NormaliseForJson(item))
                    .ToList(),
                _ => value
            };

        private static Dictionary<string, object>? NormaliseDictKeys(IDictionary? source)
        {
            if (source == null) return null;
            var result = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);
            foreach (DictionaryEntry entry in source)
                result[entry.Key?.ToString() ?? string.Empty] = entry.Value!;
            return result;
        }
    }
}
