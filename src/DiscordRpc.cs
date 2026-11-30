using System.IO.Pipes;
using System.Text;
using System.Text.Json.Nodes;

namespace AppleMusicLauncher;

/// <summary>
/// Discord Rich Presence via le canal local de l'appli Discord (\\.\pipe\discord-ipc-N), sans dépendance.
/// Tout se passe sur un thread de fond : reconnexion automatique si Discord est fermé puis rouvert,
/// et respect de la limite de Discord (une mise à jour toutes les 4 s au plus).
/// </summary>
internal sealed class DiscordRpc : IDisposable
{
    private const int OpHandshake = 0, OpFrame = 1, OpClose = 2, OpPing = 3, OpPong = 4;

    private readonly string clientId;
    private readonly object gate = new();
    private readonly SemaphoreSlim wake = new(0);
    private readonly SemaphoreSlim writeLock = new(1, 1);
    private readonly CancellationTokenSource cts = new();
    private NamedPipeClientStream? pipe;
    private JsonObject? desired;   // dernière activité voulue (null = effacer)
    private bool dirty;            // l'activité voulue n'a pas encore été envoyée
    private DateTime lastSend = DateTime.MinValue;
    private DateTime lastConnectAttempt = DateTime.MinValue;

    public DiscordRpc(string clientId)
    {
        this.clientId = clientId;
        _ = Task.Run(LoopAsync);
    }

    /// <summary>Activité à afficher (null pour l'effacer). Appelable depuis n'importe quel thread.</summary>
    public void SetActivity(JsonObject? activity)
    {
        lock (gate)
        {
            desired = activity;
            dirty = true;
        }
        wake.Release();
    }

    private async Task LoopAsync()
    {
        while (!cts.IsCancellationRequested)
        {
            try { await wake.WaitAsync(TimeSpan.FromSeconds(15), cts.Token); }
            catch (OperationCanceledException) { return; }
            while (wake.CurrentCount > 0) wake.Wait(0);

            bool needed;
            lock (gate) needed = dirty;
            if (!needed) continue;

            var wait = lastSend + TimeSpan.FromSeconds(4) - DateTime.UtcNow;
            if (wait > TimeSpan.Zero)
            {
                try { await Task.Delay(wait, cts.Token); } catch (OperationCanceledException) { return; }
            }

            var p = await EnsureConnectedAsync();
            if (p == null) continue; // nouvel essai au prochain réveil (au plus tard dans 15 s)

            JsonObject? activity;
            lock (gate)
            {
                activity = desired?.DeepClone() as JsonObject;
                dirty = false;
            }
            try
            {
                await SendAsync(p, OpFrame, new JsonObject
                {
                    ["cmd"] = "SET_ACTIVITY",
                    ["args"] = new JsonObject { ["pid"] = Environment.ProcessId, ["activity"] = activity },
                    ["nonce"] = Guid.NewGuid().ToString(),
                });
                lastSend = DateTime.UtcNow;
            }
            catch (Exception ex)
            {
                Log.Write($"[discord] envoi impossible : {ex.Message}");
                Drop(p);
                lock (gate) dirty = true;
            }
        }
    }

    private async Task<NamedPipeClientStream?> EnsureConnectedAsync()
    {
        if (pipe is { IsConnected: true } current) return current;
        if (DateTime.UtcNow - lastConnectAttempt < TimeSpan.FromSeconds(10)) return null;
        lastConnectAttempt = DateTime.UtcNow;

        for (var i = 0; i < 10; i++)
        {
            var p = new NamedPipeClientStream(".", $"discord-ipc-{i}", PipeDirection.InOut, PipeOptions.Asynchronous);
            try { await p.ConnectAsync(300, cts.Token); }
            catch { p.Dispose(); continue; }

            try
            {
                await SendAsync(p, OpHandshake, new JsonObject { ["v"] = 1, ["client_id"] = clientId });
                var (op, json) = await ReadAsync(p);
                if (op != OpFrame || !json.Contains("\"READY\""))
                {
                    Log.Write($"[discord] connexion refusée : {Trim(json)}");
                    p.Dispose();
                    return null;
                }
                pipe = p;
                Log.Write("[discord] connecté");
                _ = Task.Run(() => ReadLoopAsync(p));
                return p;
            }
            catch (Exception ex)
            {
                Log.Write($"[discord] poignée de main échouée : {ex.Message}");
                p.Dispose();
            }
        }
        return null; // Discord n'est pas lancé : rien de grave
    }

    private async Task ReadLoopAsync(NamedPipeClientStream p)
    {
        try
        {
            while (!cts.IsCancellationRequested && p.IsConnected)
            {
                var (op, json) = await ReadAsync(p);
                if (op == OpPing) await SendAsync(p, OpPong, JsonNode.Parse(json) ?? new JsonObject());
                else if (op == OpClose) break;
                else if (json.Contains("\"evt\":\"ERROR\"")) Log.Write($"[discord] erreur : {Trim(json)}");
            }
        }
        catch { /* Discord fermé ou canal coupé */ }
        if (ReferenceEquals(pipe, p))
        {
            Log.Write("[discord] déconnecté");
            Drop(p);
            lock (gate) dirty = true; // renvoyer l'activité à la reconnexion
        }
    }

    private async Task SendAsync(NamedPipeClientStream p, int op, JsonNode payload)
    {
        var body = Encoding.UTF8.GetBytes(payload.ToJsonString());
        var frame = new byte[8 + body.Length];
        BitConverter.TryWriteBytes(frame.AsSpan(0, 4), op);
        BitConverter.TryWriteBytes(frame.AsSpan(4, 4), body.Length);
        body.CopyTo(frame, 8);
        await writeLock.WaitAsync(cts.Token);
        try
        {
            await p.WriteAsync(frame, cts.Token);
            await p.FlushAsync(cts.Token);
        }
        finally { writeLock.Release(); }
    }

    private async Task<(int Op, string Json)> ReadAsync(NamedPipeClientStream p)
    {
        var header = new byte[8];
        await p.ReadExactlyAsync(header, cts.Token);
        var op = BitConverter.ToInt32(header, 0);
        var length = BitConverter.ToInt32(header, 4);
        if (length is < 0 or > 1 << 20) throw new InvalidDataException("trame Discord invalide");
        var body = new byte[length];
        await p.ReadExactlyAsync(body, cts.Token);
        return (op, Encoding.UTF8.GetString(body));
    }

    private void Drop(NamedPipeClientStream p)
    {
        if (ReferenceEquals(pipe, p)) pipe = null;
        try { p.Dispose(); } catch { /* déjà fermé */ }
    }

    private static string Trim(string s) => s.Length > 300 ? s[..300] + "…" : s;

    public void Dispose()
    {
        cts.Cancel();
        if (pipe != null) Drop(pipe); // Discord efface l'activité quand le canal se ferme
    }

    // ------------------------------------------------------------------ construction de l'activité

    /// <summary>« Écoute » : titre, artiste, pochette, barre de progression et bouton Apple Music. Null en pause.</summary>
    public static JsonObject? BuildListening(JsonObject? np)
    {
        if (np == null) return null;
        var title = Str(np, "title");
        if (string.IsNullOrWhiteSpace(title) || !Bool(np, "isPlaying")) return null;
        var artist = Str(np, "artist") ?? "";
        var album = Str(np, "album") ?? "";

        var activity = new JsonObject
        {
            ["type"] = 2, // « Écoute »
            ["details"] = Fit(title),
            ["state"] = Fit(artist.Length > 0 ? artist : album.Length > 0 ? album : "Apple Music"),
        };

        var assets = new JsonObject();
        var art = Str(np, "artwork");
        if (art != null && art.StartsWith("https://") && art.Length <= 256) assets["large_image"] = art;
        if (album.Trim().Length >= 2) assets["large_text"] = Fit(album);
        if (assets.Count > 0) activity["assets"] = assets;

        var duration = Num(np, "duration");
        if (duration > 0)
        {
            var start = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() - (long)(Num(np, "position") * 1000);
            activity["timestamps"] = new JsonObject { ["start"] = start, ["end"] = start + (long)(duration * 1000) };
        }

        var url = Str(np, "url");
        if (url != null && Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps
            && u.Host.EndsWith("apple.com", StringComparison.OrdinalIgnoreCase))
        {
            activity["buttons"] = new JsonArray(new JsonObject { ["label"] = L.T("Écouter sur Apple Music", "Listen on Apple Music"), ["url"] = url });
        }
        return activity;
    }

    // Discord exige entre 2 et 128 caractères.
    private static string Fit(string s)
    {
        s = s.Trim();
        if (s.Length < 2) s += " ♪";
        return s.Length > 128 ? s[..127] + "…" : s;
    }

    private static string? Str(JsonObject o, string k) => o[k] is JsonValue v && v.TryGetValue(out string? s) ? s : null;
    private static bool Bool(JsonObject o, string k) => o[k] is JsonValue v && v.TryGetValue(out bool b) && b;
    private static double Num(JsonObject o, string k) => o[k] is JsonValue v && v.TryGetValue(out double d) ? d : 0;
}
