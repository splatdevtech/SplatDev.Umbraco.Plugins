using System.Reflection;

namespace SplatDev.Umbraco.Themes.Base.Kits;

/// <summary>
/// What a startup kit asks <see cref="KitInstaller"/> to install.
/// </summary>
/// <param name="KitName">
/// The kit's short name, e.g. <c>corporate</c>. It names the kit's folder under
/// <c>config/themes/</c> and is what <c>config/themes/kit.lock</c> records.
/// </param>
/// <param name="ResourceAssembly">The assembly that embeds the kit's YAML.</param>
/// <param name="SchemaResource">
/// Embedded YAML holding the kit's languages, data types, document types, templates and
/// dictionary items.
/// </param>
/// <param name="SampleContentResource">Embedded YAML holding sample content only; null for none.</param>
/// <param name="InstallSampleContent">Whether the sample content is installed at all.</param>
/// <param name="SchemaVersion">
/// The schema's version, e.g. <c>2.0.0</c>. The install guard is
/// <c>config/themes/&lt;kit&gt;/kit-&lt;SchemaVersion&gt;.done</c>, so a new version installs
/// over an older one.
/// </param>
/// <param name="SampleRootTypeAlias">
/// The document type of the sample's root node, e.g. <c>corpRoot</c>. When a root node of that
/// type already exists the sample content is not installed; null to skip that check.
/// </param>
public sealed record KitInstallOptions(
    string KitName,
    Assembly ResourceAssembly,
    string SchemaResource,
    string? SampleContentResource,
    bool InstallSampleContent,
    string SchemaVersion,
    string? SampleRootTypeAlias = null);
