using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace AppleMusicLauncher;

internal sealed record PluginInfo(
    string Id, string Dir, bool IsUser, string Name, string Description,
    string? Renderer, string? Style, bool EnabledByDefault);

/// <summary>
/// Plugins = dossiers avec manifest.json + renderer.js (code dans la page) et/ou style.css.
/// Dossiers lus : ./plugins (intégrés) puis %APPDATA%\Apple Music Launcher\plugins (perso, prioritaires).
/// </summary>
internal static partial class Plugins
{
    [GeneratedRegex("^[a-z0-9][a-z0-9_-]{0,63}$")]
    private static partial Regex IdRegex();

    private static List<PluginInfo> found = [];

    public static IReadOnlyList<PluginInfo> List => found;

    public static void Discover()
    {
        var map = new Dictionary<string, PluginInfo>();
        foreach (var (rootDir, isUser) in new[] { (Paths.BuiltinPlugins, false), (Paths.UserPlugins, true) })
        {
            if (!Directory.Exists(rootDir)) continue;
            foreach (var dir in Directory.GetDirectories(rootDir))
            {
                var manifestPath = Path.Combine(dir, "manifest.json");
                if (!File.Exists(manifestPath)) continue;
                try
                {
                    var m = JsonNode.Parse(File.ReadAllText(manifestPath)) as JsonObject
                            ?? throw new InvalidDataException("manifest invalide");
                    var id = Str(m, "id") ?? Path.GetFileName(dir);
                    if (!IdRegex().IsMatch(id)) throw new InvalidDataException($"id invalide \"{id}\"");
                    if (Str(m, "main") != null)
                        Log.Write($"[plugins] {id} : \"main\" n'est plus supporté (moteur WebView2), seuls renderer et style sont chargés.");
                    map[id] = new PluginInfo(
                        id, dir, isUser,
                        Str(m, "name") ?? id,
                        Str(m, "description") ?? "",
                        Paths.Inside(dir, Str(m, "renderer")),
                        Paths.Inside(dir, Str(m, "style")),
                        m["enabledByDefault"] is JsonValue v && v.TryGetValue(out bool b) ? b : true);
                }
                catch (Exception ex) { Log.Write($"[plugins] {dir} ignoré : {ex.Message}"); }
            }
        }
        found = map.Values.OrderBy(p => p.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    private static string? Str(JsonObject o, string key) =>
        o[key] is JsonValue v && v.TryGetValue(out string? s) && !string.IsNullOrWhiteSpace(s) ? s : null;

    public static bool IsEnabled(PluginInfo p) => Settings.Get($"plugins.{p.Id}.enabled", p.EnabledByDefault);

    public static void SetEnabled(string id, bool enabled) => Settings.Set($"plugins.{id}.enabled", enabled);

    public static IEnumerable<(string Id, string Code)> RendererScripts()
    {
        foreach (var p in found.Where(IsEnabled))
        {
            if (p.Renderer == null) continue;
            string? code = null;
            try { code = File.ReadAllText(p.Renderer); } catch (Exception ex) { Log.Write($"[plugins] {p.Id} (renderer) : {ex.Message}"); }
            if (!string.IsNullOrWhiteSpace(code)) yield return (p.Id, code);
        }
    }

    public static string Styles()
    {
        var sb = new StringBuilder();
        foreach (var p in found.Where(IsEnabled))
        {
            if (p.Style == null) continue;
            try { sb.Append("/* plugin: ").Append(p.Id).AppendLine(" */").AppendLine(File.ReadAllText(p.Style)); }
            catch (Exception ex) { Log.Write($"[plugins] {p.Id} (style) : {ex.Message}"); }
        }
        return sb.ToString();
    }
}
