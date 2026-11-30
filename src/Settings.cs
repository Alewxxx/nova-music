using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace AppleMusicLauncher;

/// <summary>
/// Réglages JSON (clés à points, ex. "window.bounds"). Sauvegarde différée et atomique
/// (fichier temporaire puis remplacement) pour ne jamais corrompre settings.json.
/// </summary>
internal static class Settings
{
    private static readonly object Gate = new();
    private static readonly JsonSerializerOptions Pretty = new()
    {
        WriteIndented = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping, // "+" et accents lisibles dans settings.json
    };
    private static JsonObject? root;
    private static System.Threading.Timer? saveTimer;

    private static JsonObject Root
    {
        get
        {
            if (root != null) return root;
            try
            {
                root = JsonNode.Parse(File.ReadAllText(Paths.SettingsFile)) as JsonObject
                       ?? throw new InvalidDataException("format invalide");
            }
            catch (FileNotFoundException) { root = new JsonObject(); }
            catch (DirectoryNotFoundException) { root = new JsonObject(); }
            catch (Exception ex)
            {
                Log.Write($"[settings] illisible, copie en .bak : {ex.Message}");
                try { File.Copy(Paths.SettingsFile, Paths.SettingsFile + ".bak", true); } catch { }
                root = new JsonObject();
            }
            return root;
        }
    }

    private static string[] Parts(string key)
    {
        var parts = key.Split('.');
        if (parts.Any(string.IsNullOrWhiteSpace)) throw new ArgumentException($"clé invalide : {key}");
        return parts;
    }

    public static T Get<T>(string key, T fallback)
    {
        lock (Gate)
        {
            JsonNode? node = Root;
            foreach (var part in Parts(key))
            {
                if (node is not JsonObject obj || !obj.TryGetPropertyValue(part, out node)) return fallback;
            }
            if (node == null) return fallback;
            try { return node.Deserialize<T>() ?? fallback; } catch { return fallback; }
        }
    }

    public static void Set<T>(string key, T value)
    {
        lock (Gate)
        {
            var parts = Parts(key);
            JsonObject obj = Root;
            foreach (var part in parts[..^1])
            {
                if (obj[part] is not JsonObject child)
                {
                    child = new JsonObject();
                    obj[part] = child;
                }
                obj = child;
            }
            obj[parts[^1]] = JsonSerializer.SerializeToNode(value);
            saveTimer ??= new System.Threading.Timer(_ => Flush());
            saveTimer.Change(300, Timeout.Infinite);
        }
    }

    public static void Flush()
    {
        lock (Gate)
        {
            if (root == null) return;
            try
            {
                Directory.CreateDirectory(Paths.UserData);
                var tmp = Paths.SettingsFile + ".tmp";
                File.WriteAllText(tmp, root.ToJsonString(Pretty));
                File.Move(tmp, Paths.SettingsFile, overwrite: true);
            }
            catch (Exception ex) { Log.Error("settings", ex); }
        }
    }
}
