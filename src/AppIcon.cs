namespace AppleMusicLauncher;

/// <summary>Icône de l'appli (assets\custom.ico si présente, sinon assets\nova.ico), mise en cache par taille.</summary>
internal static class AppIcon
{
    private static readonly Dictionary<int, Icon> Cache = [];

    public static Icon Get(int size)
    {
        if (Cache.TryGetValue(size, out var cached)) return cached;
        Icon icon;
        try
        {
            // Icône perso (assets\custom.ico, voir tools\make-custom-icon.ps1) prioritaire sur celle de Nova.
            var custom = Path.Combine(Paths.AppDir, "assets", "custom.ico");
            var file = File.Exists(custom) ? custom : Path.Combine(Paths.AppDir, "assets", "nova.ico");
            icon = new Icon(file, size, size);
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
