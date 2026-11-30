using System.Text.RegularExpressions;

namespace AppleMusicLauncher;

internal sealed record ThemeInfo(string Id, string Name, string File);

/// <summary>
/// Thèmes = fichiers .css (nom affiché lu sur la 1re ligne : /* name: Mon thème */).
/// custom.css est toujours appliqué en dernier. Les dossiers perso sont surveillés (rechargement à chaud).
/// </summary>
internal static partial class Themes
{
    [GeneratedRegex(@"/\*\s*name:\s*(.+?)\s*\*/", RegexOptions.IgnoreCase)]
    private static partial Regex NameRegex();

    private const string CustomTemplate = """
        /*
          custom.css — tes retouches perso, appliquées par-dessus le thème.
          Le launcher recharge ce fichier automatiquement à chaque sauvegarde.
          Astuce : F12 ouvre les outils de développement pour trouver les sélecteurs.

          Exemple :
          :root:root { --keyColor: #ff3b6b; }
        */

        """;

    public static void EnsureUserFiles()
    {
        Paths.EnsureUserDirs();
        if (!File.Exists(Paths.CustomCss)) File.WriteAllText(Paths.CustomCss, CustomTemplate);
    }

    public static List<ThemeInfo> List()
    {
        var map = new Dictionary<string, ThemeInfo>(StringComparer.OrdinalIgnoreCase);
        foreach (var dir in new[] { Paths.BuiltinThemes, Paths.UserThemes })
        {
            if (!Directory.Exists(dir)) continue;
            foreach (var file in Directory.GetFiles(dir, "*.css"))
            {
                var id = Path.GetFileNameWithoutExtension(file);
                var name = id;
                try
                {
                    var head = File.ReadAllText(file);
                    var m = NameRegex().Match(head.Length > 300 ? head[..300] : head);
                    if (m.Success) name = m.Groups[1].Value;
                }
                catch { /* illisible : on garde l'id */ }
                map[id] = new ThemeInfo(id, name, file);
            }
        }
        return map.Values.OrderBy(t => t.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    private static string ReadSafe(string file)
    {
        try { return File.ReadAllText(file); } catch { return ""; }
    }

    public static string ActiveCss()
    {
        var id = Settings.Get<string?>("theme", null);
        if (string.IsNullOrEmpty(id)) return "";
        var theme = List().FirstOrDefault(t => t.Id.Equals(id, StringComparison.OrdinalIgnoreCase));
        return theme == null ? "" : ReadSafe(theme.File);
    }

    public static string CustomCss() => ReadSafe(Paths.CustomCss);

    /// <summary>Surveille les thèmes perso et custom.css ; onChange est appelé (thread quelconque) après modification.</summary>
    public static IDisposable Watch(Action onChange)
    {
        var watchers = new List<FileSystemWatcher>();
        void Add(string dir, string filter)
        {
            try
            {
                var w = new FileSystemWatcher(dir, filter)
                {
                    NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size,
                    EnableRaisingEvents = true,
                };
                w.Changed += (_, _) => onChange();
                w.Created += (_, _) => onChange();
                w.Deleted += (_, _) => onChange();
                w.Renamed += (_, _) => onChange();
                watchers.Add(w);
            }
            catch (Exception ex) { Log.Write($"[themes] surveillance impossible de {dir} : {ex.Message}"); }
        }
        Add(Paths.UserThemes, "*.css");
        Add(Paths.UserData, "custom.css");
        return new Disposer(() => watchers.ForEach(w => w.Dispose()));
    }

    private sealed class Disposer(Action action) : IDisposable
    {
        public void Dispose() => action();
    }
}
