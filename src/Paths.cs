namespace AppleMusicLauncher;

internal static class Paths
{
    public static string AppDir => AppContext.BaseDirectory;
    public static string PageDir => Path.Combine(AppDir, "page");
    public static string BuiltinPlugins => Path.Combine(AppDir, "plugins");
    public static string BuiltinThemes => Path.Combine(AppDir, "themes");

    public static string UserData { get; } =
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Apple Music Launcher");

    public static string UserPlugins => Path.Combine(UserData, "plugins");
    public static string UserThemes => Path.Combine(UserData, "themes");
    public static string CustomCss => Path.Combine(UserData, "custom.css");
    public static string SettingsFile => Path.Combine(UserData, "settings.json");
    public static string LogFile => Path.Combine(UserData, "launcher.log");
    public static string WebViewData => Path.Combine(UserData, "WebView2");

    public static void EnsureUserDirs()
    {
        Directory.CreateDirectory(UserPlugins);
        Directory.CreateDirectory(UserThemes);
    }

    /// <summary>Résout un chemin relatif en interdisant de sortir du dossier de base.</summary>
    public static string? Inside(string baseDir, string? relative)
    {
        if (string.IsNullOrWhiteSpace(relative)) return null;
        var root = Path.GetFullPath(baseDir).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        var full = Path.GetFullPath(Path.Combine(root, relative));
        return full.StartsWith(root, StringComparison.OrdinalIgnoreCase) ? full : null;
    }
}
