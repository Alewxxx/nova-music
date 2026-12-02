namespace AppleMusicLauncher;

/// <summary>Journal simple dans %APPDATA%\Apple Music Launcher\launcher.log (remis à zéro à chaque lancement).</summary>
internal static class Log
{
    private static readonly object Gate = new();

    /// <summary>Faux si le journal n'a pas pu être écrit : signe que le dossier de données est bloqué.</summary>
    public static bool Healthy { get; private set; } = true;

    public static string? LastError { get; private set; }

    public static void Start()
    {
        try
        {
            Directory.CreateDirectory(Paths.UserData);
            File.WriteAllText(Paths.LogFile, $"--- Nova {DateTime.Now:yyyy-MM-dd HH:mm:ss} ---{Environment.NewLine}");
        }
        catch (Exception ex) { Fail(ex); }
    }

    public static void Write(string message)
    {
        var line = $"{DateTime.Now:HH:mm:ss} {message}{Environment.NewLine}";
        System.Diagnostics.Debug.Write(line);
        lock (Gate)
        {
            try { File.AppendAllText(Paths.LogFile, line); } catch (Exception ex) { Fail(ex); }
        }
    }

    public static void Error(string where, Exception? ex) => Write($"[erreur:{where}] {ex}");

    private static void Fail(Exception ex)
    {
        Healthy = false;
        LastError = ex.Message;
    }
}
