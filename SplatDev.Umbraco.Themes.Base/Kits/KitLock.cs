namespace SplatDev.Umbraco.Themes.Base.Kits;

/// <summary>
/// <c>config/themes/kit.lock</c>: the name of the first kit installed on the site. Only one
/// kit may be installed per site, because the kits define overlapping root types and a
/// site with two of them has two competing home pages.
/// </summary>
internal static class KitLock
{
    public const string FileName = "kit.lock";

    /// <summary>The kit that owns the site, or null when no kit has been installed.</summary>
    public static string? ReadOwner(string themesDir)
    {
        var path = Path.Combine(themesDir, FileName);
        if (!File.Exists(path))
            return null;

        var owner = File.ReadAllText(path).Trim();
        return owner.Length == 0 ? null : owner;
    }

    /// <summary>True when <paramref name="kitName"/> may install: no owner yet, or it is the owner.</summary>
    public static bool Allows(string? owner, string kitName) =>
        owner is null || string.Equals(owner, kitName, StringComparison.OrdinalIgnoreCase);

    public static void Claim(string themesDir, string kitName)
    {
        Directory.CreateDirectory(themesDir);
        File.WriteAllText(Path.Combine(themesDir, FileName), kitName);
    }
}
