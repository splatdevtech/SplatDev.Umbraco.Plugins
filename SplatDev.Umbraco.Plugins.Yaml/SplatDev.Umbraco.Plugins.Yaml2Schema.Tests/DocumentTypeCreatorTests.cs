using Xunit;
using Moq;
using System;
using System.Collections.Generic;
using System.Linq;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Services;
using SplatDev.Umbraco.Plugins.Yaml2Schema.Models;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Strings;
using Microsoft.Extensions.Logging;

namespace SplatDev.Umbraco.Plugins.Yaml2Schema.Tests
{
    public class DocumentTypeCreatorTests
    {
        private readonly Mock<IContentTypeService> _mockDocTypeService;
        private readonly Mock<IDataTypeService> _mockDataTypeService;
        private readonly Mock<ITemplateService> _mockTemplateService;
        private readonly DocumentTypeCreator _creator;
        private readonly IShortStringHelper _shortStringHelper;

        public DocumentTypeCreatorTests()
        {
            _mockDocTypeService = new Mock<IContentTypeService>();
            _mockDataTypeService = new Mock<IDataTypeService>();
            _mockTemplateService = new Mock<ITemplateService>();

            var shortStringHelper = new Mock<IShortStringHelper>();
            shortStringHelper
                .Setup(x => x.CleanStringForSafeAlias(It.IsAny<string>()))
                .Returns((string s) => s.ToLower().Replace(" ", ""));
            // PropertyType sanitises its alias through CleanString; pass it through.
            shortStringHelper
                .Setup(x => x.CleanString(It.IsAny<string>(), It.IsAny<CleanStringType>()))
                .Returns((string s, CleanStringType _) => s);
            _shortStringHelper = shortStringHelper.Object;

            _creator = new DocumentTypeCreator(
                _mockDocTypeService.Object,
                _mockDataTypeService.Object,
                _mockTemplateService.Object,
                shortStringHelper.Object);
        }

        // ── CREATE ────────────────────────────────────────────────────────────

        [Fact]
        public void CreateDocumentTypes_ShouldCreateFromYaml()
        {
            _mockDocTypeService.Setup(x => x.Get(It.IsAny<string>())).Returns((IContentType?)null);

            var mockDataType = new Mock<IDataType>();
            _mockDataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(mockDataType.Object);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType
                {
                    Alias = "page", Name = "Page", Icon = "icon-document", AllowAsRoot = true,
                    Tabs = new List<YamlTab>
                    {
                        new YamlTab
                        {
                            Name = "Content",
                            Properties = new List<YamlProperty>
                            {
                                new YamlProperty { Alias = "title", Name = "Title", DataType = "textString", Required = true }
                            }
                        }
                    }
                }
            });

            _mockDocTypeService.Verify(x => x.Save(It.IsAny<IContentType>()), Times.Once);
        }

        [Fact]
        public void CreateDocumentTypes_ShouldSkipDuplicateAliases()
        {
            _mockDocTypeService.Setup(x => x.Get(It.IsAny<string>())).Returns((IContentType?)null);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType { Alias = "page", Name = "Page",   Tabs = new() },
                new YamlDocumentType { Alias = "page", Name = "Page 2", Tabs = new() }
            });

            _mockDocTypeService.Verify(x => x.Save(It.IsAny<IContentType>()), Times.Once);
        }

        [Fact]
        public void CreateDocumentTypes_ShouldThrowOnNullList()
        {
            Assert.Throws<ArgumentNullException>(() => _creator.CreateDocumentTypes(null!));
        }

        // ── REMOVE ────────────────────────────────────────────────────────────

        [Fact]
        public void CreateDocumentTypes_ShouldRemoveExistingDocumentType()
        {
            var existing = new Mock<IContentType>();
            _mockDocTypeService.Setup(x => x.Get("page")).Returns(existing.Object);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType { Alias = "page", Name = "Page", Remove = true, Tabs = new() }
            });

            _mockDocTypeService.Verify(x => x.Delete(existing.Object, It.IsAny<int>()), Times.Once);
            _mockDocTypeService.Verify(x => x.Save(It.IsAny<IContentType>()), Times.Never);
        }

        [Fact]
        public void CreateDocumentTypes_ShouldNotThrowWhenRemoveTargetMissing()
        {
            _mockDocTypeService.Setup(x => x.Get(It.IsAny<string>())).Returns((IContentType?)null);

            var ex = Record.Exception(() => _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType { Alias = "gone", Name = "Gone", Remove = true, Tabs = new() }
            }));

            Assert.Null(ex);
            _mockDocTypeService.Verify(x => x.Delete(It.IsAny<IContentType>(), It.IsAny<int>()), Times.Never);
        }

        // ── UPDATE ────────────────────────────────────────────────────────────

        [Fact]
        public void CreateDocumentTypes_ShouldUpdateExistingDocumentType()
        {
            var existing = new Mock<IContentType>();
            existing.Setup(x => x.PropertyGroups).Returns(new PropertyGroupCollection());
            existing.Setup(x => x.AllowedContentTypes).Returns(Enumerable.Empty<ContentTypeSort>());

            _mockDocTypeService.Setup(x => x.Get("page")).Returns(existing.Object);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType { Alias = "page", Name = "Page Updated", Update = true, Tabs = new() }
            });

            _mockDocTypeService.Verify(x => x.Save(existing.Object), Times.Once);
        }

        [Fact]
        public void CreateDocumentTypes_ShouldCreateWhenUpdateAndNotExists()
        {
            // update:true but not found → fall through to create
            _mockDocTypeService.Setup(x => x.Get(It.IsAny<string>())).Returns((IContentType?)null);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType { Alias = "newPage", Name = "New Page", Update = true, Tabs = new() }
            });

            _mockDocTypeService.Verify(x => x.Save(It.IsAny<IContentType>()), Times.Once);
        }
        [Fact]
        public void CreateDocumentTypes_UpdateWithNewTab_SkipsAliasAlreadyOnTheType()
        {
            // Two themes both define contactPage: the first puts formHeadline on
            // its Content tab, the second on a Form tab the type does not have
            // yet. The new tab must not bring a second formHeadline with it —
            // Models Builder refuses to build any model when one type carries
            // the same alias twice.
            var dataType = new Mock<IDataType>();
            dataType.Setup(x => x.EditorAlias).Returns("Umbraco.TextBox");
            _mockDataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(dataType.Object);

            var existingProp = new PropertyType(_shortStringHelper, dataType.Object) { Alias = "formHeadline" };
            var groups = new PropertyGroupCollection();
            var existing = new Mock<IContentType>();
            existing.Setup(x => x.PropertyGroups).Returns(groups);
            existing.Setup(x => x.PropertyTypes).Returns(new[] { existingProp });
            existing.Setup(x => x.AllowedContentTypes).Returns(Enumerable.Empty<ContentTypeSort>());
            _mockDocTypeService.Setup(x => x.Get("contactPage")).Returns(existing.Object);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType
                {
                    Alias = "contactPage", Name = "Contact Page", Update = true,
                    Tabs = new()
                    {
                        new YamlTab
                        {
                            Name = "Form",
                            Properties = new()
                            {
                                new YamlProperty { Alias = "FormHeadline", Name = "Form Headline", DataType = "textString" },
                                new YamlProperty { Alias = "successMessage", Name = "Success Message", DataType = "textString" },
                                new YamlProperty { Alias = "successMessage", Name = "Again", DataType = "textString" },
                            }
                        }
                    }
                }
            });

            var form = Assert.Single(groups);
            Assert.Equal(new[] { "successMessage" }, form.PropertyTypes!.Select(p => p.Alias).ToArray());
            _mockDocTypeService.Verify(x => x.Save(existing.Object), Times.Once);
        }
        [Fact]
        public void CreateDocumentTypes_UpdateWithNewTab_AllDuplicates_AddsNoEmptyTab()
        {
            var dataType = new Mock<IDataType>();
            dataType.Setup(x => x.EditorAlias).Returns("Umbraco.TextBox");
            _mockDataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(dataType.Object);

            var inherited = new PropertyType(_shortStringHelper, dataType.Object) { Alias = "metaTitle" };
            var groups = new PropertyGroupCollection();
            var existing = new Mock<IContentType>();
            existing.Setup(x => x.PropertyGroups).Returns(groups);
            existing.Setup(x => x.CompositionPropertyTypes).Returns(new[] { inherited });
            existing.Setup(x => x.AllowedContentTypes).Returns(Enumerable.Empty<ContentTypeSort>());
            _mockDocTypeService.Setup(x => x.Get("page")).Returns(existing.Object);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType
                {
                    Alias = "page", Name = "Page", Update = true,
                    Tabs = new()
                    {
                        new YamlTab
                        {
                            Name = "SEO",
                            Properties = new() { new YamlProperty { Alias = "metaTitle", Name = "Meta Title", DataType = "textString" } }
                        }
                    }
                }
            });

            Assert.Empty(groups);
        }
        [Fact]
        public void CreateDocumentTypes_Update_SkipsAliasDefinedByATypeComposingIt()
        {
            // Base adds title to basePage, but Blog's blogPost already composes
            // basePage and has its own title. Umbraco rejects that save with an
            // InvalidCompositionException, which used to abort the whole theme.
            var dataType = new Mock<IDataType>();
            dataType.Setup(x => x.EditorAlias).Returns("Umbraco.TextBox");
            _mockDataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(dataType.Object);

            var groups = new PropertyGroupCollection();
            var basePage = new Mock<IContentType>();
            basePage.Setup(x => x.Id).Returns(1001);
            basePage.Setup(x => x.PropertyGroups).Returns(groups);
            basePage.Setup(x => x.AllowedContentTypes).Returns(Enumerable.Empty<ContentTypeSort>());
            _mockDocTypeService.Setup(x => x.Get("basePage")).Returns(basePage.Object);

            var blogPost = new Mock<IContentType>();
            blogPost.Setup(x => x.PropertyTypes).Returns(new[] { new PropertyType(_shortStringHelper, dataType.Object) { Alias = "title" } });
            _mockDocTypeService.Setup(x => x.GetComposedOf(1001)).Returns(new[] { blogPost.Object });

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType
                {
                    Alias = "basePage", Name = "Base Page", Update = true,
                    Tabs = new()
                    {
                        new YamlTab
                        {
                            Name = "Content",
                            Properties = new()
                            {
                                new YamlProperty { Alias = "title", Name = "Title", DataType = "textString" },
                                new YamlProperty { Alias = "summary", Name = "Summary", DataType = "textString" },
                            }
                        }
                    }
                }
            });

            var tab = Assert.Single(groups);
            Assert.Equal(new[] { "summary" }, tab.PropertyTypes!.Select(p => p.Alias).ToArray());
            _mockDocTypeService.Verify(x => x.Save(basePage.Object), Times.Once);
        }
        [Fact]
        public void CreateDocumentTypes_Create_SkipsAliasItsCompositionAlreadyDefines()
        {
            // The other install order: Base created basePage with a title first,
            // then Blog creates blogPost with its own title composing basePage.
            var dataType = new Mock<IDataType>();
            dataType.Setup(x => x.EditorAlias).Returns("Umbraco.TextBox");
            _mockDataTypeService.Setup(x => x.GetDataType(It.IsAny<string>())).Returns(dataType.Object);

            var basePage = new Mock<IContentType>();
            basePage.Setup(x => x.Alias).Returns("basePage");
            basePage.Setup(x => x.PropertyTypes).Returns(new[] { new PropertyType(_shortStringHelper, dataType.Object) { Alias = "title" } });
            _mockDocTypeService.Setup(x => x.Get("basePage")).Returns(basePage.Object);
            _mockDocTypeService.Setup(x => x.Get("blogPost")).Returns((IContentType?)null);

            IContentType? saved = null;
            _mockDocTypeService.Setup(x => x.Save(It.IsAny<IContentType>(), It.IsAny<int>()))
                .Callback<IContentType, int>((ct, _) => saved ??= ct);

            _creator.CreateDocumentTypes(new List<YamlDocumentType>
            {
                new YamlDocumentType
                {
                    Alias = "blogPost", Name = "Blog Post",
                    Tabs = new()
                    {
                        new YamlTab
                        {
                            Name = "Content",
                            Properties = new()
                            {
                                new YamlProperty { Alias = "Title", Name = "Title", DataType = "textString" },
                                new YamlProperty { Alias = "body", Name = "Body", DataType = "textString" },
                            }
                        }
                    }
                    ,Compositions = new() { "basePage" }
                }
            });

            Assert.NotNull(saved);
            Assert.Equal(new[] { "body" }, saved!.PropertyTypes.Select(p => p.Alias).ToArray());
        }
    }
}
