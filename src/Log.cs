namespace AppleMusicLauncher;

/// <summary>Journal simple dans %APPDATA%\Apple Music Launcher\launcher.log (remis à zéro à chaque lancement).</summary>
internal static class Log
{
    private static readonly object Gate = new();

    public static void Start()
    {
        try
        {
            Directory.CreateDirectory(Paths.UserData);
            File.WriteAllText(Paths.LogFile, $"--- Apple Music Launcher {DateTime.Now:yyyy-MM-dd HH:mm:ss} ---{Environment.NewLine}");
        }
        catch { /* pas de log, tant pis */ }
    }

    public static void Write(string message)
    {
        var line = $"{DateTime.Now:HH:mm:ss} {message}{Environment.NewLine}";
        System.Diagnostics.Debug.Write(line);
        lock (Gate)
        {
            try { File.AppendAllText(Paths.LogFile, line); } catch { /* fichier verrouillé : on ignore */ }
        }
    }

    public static void Error(string where, Exception? ex) => Write($"[erreur:{where}] {ex}");
}
