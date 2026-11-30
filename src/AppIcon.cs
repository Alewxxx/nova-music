namespace AppleMusicLauncher;

/// <summary>Icône de l'appli (assets\nova.ico, générée par tools\make-icon.ps1), mise en cache par taille.</summary>
internal static class AppIcon
{
    private static readonly Dictionary<int, Icon> Cache = [];

    public static Icon Get(int size)
    {
        if (Cache.TryGetValue(size, out var cached)) return cached;
        Icon icon;
        try
        {
            icon = new Icon(Path.Combine(Paths.AppDir, "assets", "nova.ico"), size, size);
        }
        catch (Exception ex)
        {
            Log.Write($"[icône] nova.ico introuvable, icône de secours : {ex.Message}");
            icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!) ?? SystemIcons.Application;
        }
        Cache[size] = icon;
        return icon;
    }
}
