using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace AppleMusicLauncher;

internal sealed record WindowBounds(int x, int y, int width, int height);

internal sealed record NowPlaying(string Id, string Title, string Artist, string Album, bool IsPlaying);

/// <summary>Fenêtre principale : music.apple.com dans WebView2 + menu, zone de notification, raccourcis, plugins, thèmes.</summary>
internal sealed class MainForm : Form
{
    private const string DefaultStartUrl = "https://music.apple.com/";
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RunValue = "AppleMusicLauncher";

    private static readonly Dictionary<string, string> DefaultHotkeys = new()
    {
        ["playPause"] = "Ctrl+Alt+P",
        ["next"] = "Ctrl+Alt+Right",
        ["previous"] = "Ctrl+Alt+Left",
        ["show"] = "Ctrl+Alt+Home",
    };

    private const int TopResizeStrip = 4; // bande de redimensionnement en haut quand la page dessine la barre

    private readonly WebView2 web;
    private readonly MenuStrip menu = new();
    private readonly TitleBar titleBar;
    private readonly NotifyIcon tray = new();
    private ToolStrip menuTarget;
    private bool integratedTitleBar; // true quand la page (Nova) fournit sa propre barre de titre
    private readonly bool startHidden;
    private readonly List<string> scriptIds = [];
    private readonly System.Windows.Forms.Timer stylesDebounce = new() { Interval = 200 };
    private readonly System.Windows.Forms.Timer boundsDebounce = new() { Interval = 500 };
    private Hotkeys? hotkeys;
    private IDisposable? themeWatcher;
    private bool quitting;
    private bool fullscreen;
    private FormWindowState stateBeforeFullscreen;
    private NowPlaying? current;
    private string? lastNotifiedId;

    private CoreWebView2? Core => web.CoreWebView2;

    public MainForm(bool startHidden)
    {
        this.startHidden = startHidden;
        Text = "Nova";
        Icon = AppIcon.Get(64);
        MinimumSize = new Size(860, 560);
        BackColor = Palette.Background;
        RestoreSavedBounds();
        TopMost = Settings.Get("window.alwaysOnTop", false);
        if (startHidden) Opacity = 0; // évite un flash avant de se cacher

        // Ordre d'ancrage : la barre de titre tout en haut, puis la barre de menus (F10), puis la page.
        web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        titleBar = new TitleBar(this) { Dock = DockStyle.Top };
        titleBar.MenuRequested += () => ShowAppMenu();
        Controls.Add(web);
        Controls.Add(menu);
        Controls.Add(titleBar);
        MainMenuStrip = menu;
        menuTarget = menu;
        menu.BackColor = Palette.Background;
        menu.Visible = Settings.Get("menuBar", false);
        Resize += (_, _) => OnWindowStateMaybeChanged();

        SetupTray();
        BuildMenu();

        stylesDebounce.Tick += (_, _) => { stylesDebounce.Stop(); PushStyles(); BuildMenu(); };
        boundsDebounce.Tick += (_, _) => { boundsDebounce.Stop(); SaveBounds(); };
        Move += (_, _) => { boundsDebounce.Stop(); boundsDebounce.Start(); };
        Resize += (_, _) => { boundsDebounce.Stop(); boundsDebounce.Start(); };
        Load += async (_, _) => await InitAsync();
        Shown += (_, _) =>
        {
            if (!this.startHidden) return;
            Hide();
            Opacity = 1;
        };
        FormClosing += OnFormClosing;
    }

    // ------------------------------------------------------------------ WebView2

    private async Task InitAsync()
    {
        try
        {
            Themes.EnsureUserFiles();
            Plugins.Discover();
            var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var env = await CoreWebView2Environment.CreateAsync(null, Paths.WebViewData, options);
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this,
                L.T("Le moteur WebView2 de Microsoft est introuvable.\nInstalle-le (gratuit) depuis :\nhttps://go.microsoft.com/fwlink/p/?LinkId=2124703",
                    "Microsoft's WebView2 runtime was not found.\nInstall it (free) from:\nhttps://go.microsoft.com/fwlink/p/?LinkId=2124703"),
                "Nova", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Quit();
            return;
        }
        catch (Exception ex)
        {
            Log.Error("init", ex);
            MessageBox.Show(this, ex.Message, L.T("Erreur au démarrage", "Startup error"), MessageBoxButtons.OK, MessageBoxIcon.Error);
            Quit();
            return;
        }

        var core = Core!;
        Log.Write($"[webview2] runtime {core.Environment.BrowserVersionString}");
        core.Settings.AreDevToolsEnabled = true;
        core.Settings.IsStatusBarEnabled = false;
        // Permet à la page de déclarer sa barre de titre en CSS (app-region: drag) : déplacement, double-clic, ancrage.
        core.Settings.IsNonClientRegionSupportEnabled = true;
        core.Profile.PreferredColorScheme = ColorScheme(Settings.Get("appearance", "system"));

        // Sécurité : on ne navigue que sur apple.com ; le reste s'ouvre dans le navigateur par défaut.
        core.NavigationStarting += (_, e) =>
        {
            if (IsAppleUrl(e.Uri) || e.Uri == "about:blank") return;
            e.Cancel = true;
            OpenExternal(e.Uri);
        };
        // Les popups apple.com (connexion à l'identifiant Apple) restent dans l'app.
        // Fenêtres d'apple.com (connexion à l'identifiant Apple) : ouvertes par Nova, au premier plan et suivies
        // dans le journal. Le reste s'ouvre dans le navigateur par défaut.
        core.NewWindowRequested += async (_, e) =>
        {
            if (!IsAppleUrl(e.Uri) && e.Uri != "about:blank")
            {
                e.Handled = true;
                OpenExternal(e.Uri);
                return;
            }
            Log.Write($"[connexion] fenêtre demandée : {e.Uri.Split('?')[0]}");
            var deferral = e.GetDeferral();
            try
            {
                e.NewWindow = await CreatePopupAsync(e.WindowFeatures);
                e.Handled = true;
            }
            catch (Exception ex) { Log.Error("popup", ex); } // à défaut, WebView2 ouvre sa propre fenêtre
            finally { deferral.Complete(); }
        };
        core.WebMessageReceived += OnWebMessage;
        core.DocumentTitleChanged += (_, _) => UpdateTitle();
        core.ContainsFullScreenElementChanged += (_, _) => SetFullscreen(core.ContainsFullScreenElement);
        core.ProcessFailed += (_, e) =>
        {
            Log.Write($"[page] processus en échec : {e.ProcessFailedKind} ({e.Reason})");
            if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited
                or CoreWebView2ProcessFailedKind.RenderProcessUnresponsive)
                BeginInvoke(() => Core?.Reload()); // auto-réparation
            else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
                BeginInvoke(Relaunch); // le moteur entier est arrêté (souvent après une mise en veille) : on repart à neuf
        };
        core.WebResourceResponseReceived += (_, e) =>
        {
            var status = e.Response?.StatusCode ?? 0;
            if (status >= 400 && IsAppleUrl(e.Request.Uri))
                Log.Write($"[réseau] {status} {e.Request.Method} {e.Request.Uri.Split('?')[0]}");
        };
        await HookConsoleAsync(core);

        await RegisterScriptsAsync();
        themeWatcher = Themes.Watch(() =>
        {
            try { BeginInvoke(() => { stylesDebounce.Stop(); stylesDebounce.Start(); }); }
            catch (InvalidOperationException) { /* fenêtre fermée */ }
        });
        BuildMenu();
        ApplyDiscord();
        core.Navigate(StartUrl);

        if (!Log.Healthy) WarnDataFolderBlocked();
    }

    /// <summary>Le dossier de données refuse les écritures : la connexion à Apple ne pourra pas être enregistrée.</summary>
    private void WarnDataFolderBlocked()
    {
        Notify(L.T("Nova n'arrive pas à enregistrer ses fichiers", "Nova can't save its files"),
            L.T("La connexion à Apple Music risque d'échouer. Ferme Nova (⋯ → Quitter) puis relance-le. Si ça continue, vérifie ton antivirus.",
                "Signing in to Apple Music may fail. Quit Nova (⋯ → Quit) and start it again. If it keeps happening, check your antivirus."));
    }

    /// <summary>Redémarre Nova proprement (la nouvelle instance attend que celle-ci soit fermée).</summary>
    private void Relaunch()
    {
        Log.Write("[webview2] moteur arrêté : redémarrage de Nova");
        try { Process.Start(new ProcessStartInfo(Environment.ProcessPath!, "--relaunch") { UseShellExecute = false }); }
        catch (Exception ex) { Log.Error("relance", ex); }
        Quit();
    }

    /// <summary>Fenêtre de connexion Apple : au-dessus de Nova et centrée, même moteur (même session).</summary>
    private async Task<CoreWebView2> CreatePopupAsync(CoreWebView2WindowFeatures features)
    {
        var size = new Size(
            features.HasSize ? Math.Clamp((int)features.Width, 420, 1000) : 520,
            features.HasSize ? Math.Clamp((int)features.Height, 520, 900) : 700);
        var popup = new Form
        {
            Text = "Apple",
            Icon = AppIcon.Get(32),
            ShowInTaskbar = false,
            StartPosition = FormStartPosition.Manual,
            ClientSize = size,
            BackColor = Color.White,
        };
        var view = new WebView2 { Dock = DockStyle.Fill };
        popup.Controls.Add(view);
        popup.HandleCreated += (_, _) => Native.StyleWindow(popup.Handle);
        popup.Location = new Point(Left + (Width - popup.Width) / 2, Top + Math.Max(0, (Height - popup.Height) / 2));
        popup.Show(this); // fenêtre « possédée » : toujours au-dessus de Nova
        popup.FormClosed += (_, _) =>
        {
            Log.Write("[connexion] fenêtre fermée");
            view.Dispose();
        };

        await view.EnsureCoreWebView2Async(Core!.Environment);
        var pc = view.CoreWebView2;
        pc.WindowCloseRequested += (_, _) => popup.Close();
        pc.DocumentTitleChanged += (_, _) => popup.Text = string.IsNullOrWhiteSpace(pc.DocumentTitle) ? "Apple" : pc.DocumentTitle;
        pc.NavigationStarting += (_, e) => Log.Write($"[connexion] → {e.Uri.Split('?')[0]}");
        pc.NavigationCompleted += (_, e) =>
        {
            if (!e.IsSuccess) Log.Write($"[connexion] échec de chargement : {e.WebErrorStatus}");
        };
        return pc;
    }

    /// <summary>Erreurs et avertissements de la page recopiés dans launcher.log.</summary>
    private static async Task HookConsoleAsync(CoreWebView2 core)
    {
        try
        {
            await core.CallDevToolsProtocolMethodAsync("Runtime.enable", "{}");
            core.GetDevToolsProtocolEventReceiver("Runtime.consoleAPICalled").DevToolsProtocolEventReceived += (_, e) =>
            {
                var n = JsonNode.Parse(e.ParameterObjectAsJson);
                var type = n?["type"]?.ToString();
                if (type is not ("error" or "warning")) return;
                var parts = (n?["args"] as JsonArray)?.Select(a => a?["value"]?.ToString() ?? a?["description"]?.ToString() ?? "") ?? [];
                var text = string.Join(" ", parts);
                if (text.Contains("eventQueue overflow") || text.Contains("debugSource")) return;
                Log.Write($"[page:{type}] {(text.Length > 600 ? text[..600] + "…" : text)}");
            };
        }
        catch (Exception ex) { Log.Write($"[console] indisponible : {ex.Message}"); }
    }

    /// <summary>Scripts injectés à chaque chargement : pont + API `launcher`, puis un script isolé par plugin.</summary>
    private async Task RegisterScriptsAsync()
    {
        var core = Core;
        if (core == null) return;
        foreach (var id in scriptIds) core.RemoveScriptToExecuteOnDocumentCreated(id);
        scriptIds.Clear();

        const string guard =
            "if (window.top !== window || location.protocol !== 'https:' || !/(^|\\.)apple\\.com$/.test(location.hostname)) return;";
        var bridge = File.ReadAllText(Path.Combine(Paths.PageDir, "bridge.js"));
        var runtime = File.ReadAllText(Path.Combine(Paths.PageDir, "runtime.js"));
        scriptIds.Add(await core.AddScriptToExecuteOnDocumentCreatedAsync($"(() => {{ {guard}\n{bridge}\n{runtime}\n}})();"));

        foreach (var (id, code) in Plugins.RendererScripts())
        {
            var js = $$"""
                (() => { {{guard}}
                  if (!window.launcher) return;
                  try { (function (launcher) {
                {{code}}
                  })(window.launcher.scope({{JsonSerializer.Serialize(id)}})); }
                  catch (e) { console.error('[plugin {{id}}]', e); }
                })();
                """;
            scriptIds.Add(await core.AddScriptToExecuteOnDocumentCreatedAsync(js));
        }
    }

    private void PushStyles()
    {
        var css = string.Join("\n", new[] { Plugins.Styles(), Themes.ActiveCss(), Themes.CustomCss() }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
        SendToPage("launcher:styles", css);
    }

    private void SendToPage(string eventName, object? data)
    {
        if (Core == null) return;
        try { Core.PostWebMessageAsJson(JsonSerializer.Serialize(new { @event = eventName, data })); }
        catch (Exception ex) { Log.Write($"[bridge] envoi impossible : {ex.Message}"); }
    }

    private void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!IsAppleUrl(e.Source)) return;
        JsonObject? msg;
        try { msg = JsonNode.Parse(e.WebMessageAsJson) as JsonObject; } catch { return; }
        var name = Str(msg, "event");
        var data = msg?["data"];
        switch (name)
        {
            case "launcher:hello":
                SendToPage("launcher:lang", L.Code);
                PushStyles();
                SendWindowState();
                break;
            case "now-playing": OnNowPlaying(data as JsonObject); break;
            // Barre de titre fournie par la page (Nova) : boutons de fenêtre et menu.
            case "window:integrated":
                SetIntegratedTitleBar(data is JsonValue iv && iv.TryGetValue(out bool integrated) && integrated);
                break;
            case "window:minimize": WindowState = FormWindowState.Minimized; break;
            case "window:maximize":
                WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                break;
            case "window:close": Close(); break;
            case "window:menu": ShowAppMenu(); break;
            case "launcher:notify":
                if (data is JsonObject n) Notify(Str(n, "title") ?? "Apple Music", Str(n, "body") ?? "");
                break;
            case "launcher:diag": Log.Write($"[diag] {data?.ToJsonString()}"); break;
            case "launcher:start-url":
                // Page ouverte au prochain lancement (choisie par un plugin, ex. Interface perso).
                if (data is JsonValue v && v.TryGetValue(out string? url) && IsAppleUrl(url)
                    && url != Settings.Get<string?>("startUrl", null))
                    Settings.Set("startUrl", url);
                break;
        }
    }

    private static string StartUrl
    {
        get
        {
            var url = Settings.Get<string?>("startUrl", null);
            return IsAppleUrl(url) ? url! : DefaultStartUrl;
        }
    }

    private static string? Str(JsonObject? o, string key) =>
        o?[key] is JsonValue v && v.TryGetValue(out string? s) ? s : null;

    // ------------------------------------------------------------------ lecture

    private void RunMusic(string body)
    {
        Core?.ExecuteScriptAsync(
            "(async () => { const mk = window.MusicKit && MusicKit.getInstance && MusicKit.getInstance(); if (!mk) return; "
            + body + " })().catch(e => console.error('[launcher]', e));");
    }

    private void PlayPause() => RunMusic("if (mk.isPlaying) await mk.pause(); else await mk.play();");
    private void Next() => RunMusic("await mk.skipToNextItem();");
    private void Previous() => RunMusic("await mk.skipToPreviousItem();");

    private void OnNowPlaying(JsonObject? data)
    {
        lastNowPlaying = data?.DeepClone() as JsonObject;
        discord?.SetActivity(DiscordRpc.BuildListening(lastNowPlaying));
        var title = Str(data, "title");
        current = string.IsNullOrEmpty(title)
            ? null
            : new NowPlaying(Str(data, "id") ?? "", title, Str(data, "artist") ?? "", Str(data, "album") ?? "",
                data?["isPlaying"] is JsonValue v && v.TryGetValue(out bool playing) && playing);
        UpdateTitle();

        if (current is { IsPlaying: true } && current.Id != lastNotifiedId && Settings.Get("features.notifications", false))
        {
            lastNotifiedId = current.Id;
            var focused = Visible && WindowState != FormWindowState.Minimized && ActiveForm == this;
            if (!focused)
                Notify(current.Title, string.Join(" — ", new[] { current.Artist, current.Album }.Where(s => s.Length > 0)));
        }
    }

    private void UpdateTitle()
    {
        if (current != null && Settings.Get("features.nowPlayingTitle", true))
        {
            var label = $"{(current.IsPlaying ? "▶" : "⏸")} {current.Title}{(current.Artist.Length > 0 ? " — " + current.Artist : "")}";
            Text = label;
            tray.Text = label.Length > 120 ? label[..120] : label;
        }
        else
        {
            Text = "Nova";
            tray.Text = "Nova";
        }
        titleBar.SetTitle(Text);
    }

    private void Notify(string title, string body) =>
        tray.ShowBalloonTip(4000, string.IsNullOrWhiteSpace(title) ? "Apple Music" : title,
            string.IsNullOrWhiteSpace(body) ? " " : body, ToolTipIcon.None);

    // ------------------------------------------------------------------ fenêtre

    private void RestoreSavedBounds()
    {
        var b = Settings.Get<WindowBounds?>("window.bounds", null);
        if (b is { width: >= 400, height: >= 300 })
        {
            var rect = new Rectangle(b.x, b.y, b.width, b.height);
            var visible = Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(Rectangle.Inflate(rect, -80, -40)));
            StartPosition = visible ? FormStartPosition.Manual : FormStartPosition.CenterScreen;
            if (visible) Bounds = rect; else Size = rect.Size;
        }
        else
        {
            StartPosition = FormStartPosition.CenterScreen;
            Size = new Size(1280, 820);
        }
        if (Settings.Get("window.maximized", false)) WindowState = FormWindowState.Maximized;
    }

    private void SaveBounds()
    {
        if (fullscreen || WindowState == FormWindowState.Minimized || !Visible) return;
        var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        Settings.Set("window.bounds", new WindowBounds(r.X, r.Y, r.Width, r.Height));
        Settings.Set("window.maximized", WindowState == FormWindowState.Maximized);
    }

    public void ShowFromOutside()
    {
        if (!Visible) Show();
        Opacity = 1;
        if (WindowState == FormWindowState.Minimized)
            WindowState = Settings.Get("window.maximized", false) ? FormWindowState.Maximized : FormWindowState.Normal;
        Activate();
    }

    private void ToggleWindow()
    {
        if (Visible && WindowState != FormWindowState.Minimized) Hide();
        else ShowFromOutside();
    }

    private void SetFullscreen(bool on)
    {
        if (on == fullscreen) return;
        fullscreen = on;
        if (on)
        {
            stateBeforeFullscreen = WindowState;
            menu.Visible = false;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;
            WindowState = FormWindowState.Maximized;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            WindowState = stateBeforeFullscreen;
            menu.Visible = Settings.Get("menuBar", false);
        }
        UpdateChrome();
    }

    // ------------------------------------------------------------------ barre de titre personnalisée

    private void SetIntegratedTitleBar(bool integrated)
    {
        if (integrated == integratedTitleBar) return;
        integratedTitleBar = integrated;
        UpdateChrome();
    }

    /// <summary>Affiche la barre de titre du launcher seulement si la page n'a pas la sienne ; bande de redimensionnement en haut.</summary>
    private void UpdateChrome()
    {
        titleBar.Visible = !integratedTitleBar && !fullscreen;
        var strip = integratedTitleBar && !fullscreen && WindowState == FormWindowState.Normal ? TopResizeStrip : 0;
        if (Padding.Top != strip) Padding = new Padding(0, strip, 0, 0);
        titleBar.SetMaximized(WindowState == FormWindowState.Maximized);
    }

    // ------------------------------------------------------------------ Discord

    private DiscordRpc? discord;
    private JsonObject? lastNowPlaying;

    /// <summary>Application Discord de Nova : la Rich Presence marche tout de suite, sans rien créer.
    /// (Un ID d'application Discord n'est pas un secret ; on peut le remplacer par le sien dans le menu.)</summary>
    private const string DefaultDiscordClientId = "1576722756072902838";

    private static bool IsDiscordId(string? id) => id is { Length: >= 15 and <= 22 } && id.All(char.IsAsciiDigit);

    /// <summary>(Re)lance la Rich Presence selon les réglages (activée par défaut avec l'application de Nova).</summary>
    private void ApplyDiscord()
    {
        discord?.Dispose();
        discord = null;
        if (!Settings.Get("features.discord", true)) return;
        var id = Settings.Get<string?>("discord.clientId", null);
        if (!IsDiscordId(id)) id = DefaultDiscordClientId;
        discord = new DiscordRpc(id!);
        discord.SetActivity(DiscordRpc.BuildListening(lastNowPlaying));
    }

    private void AskDiscordClientId()
    {
        var id = InputDialog.Show(this, "Discord Rich Presence",
            L.T("Facultatif : l'« Application ID » de ta propre application Discord.\nLaisse vide pour utiliser celle de Nova.",
                "Optional: the Application ID of your own Discord application.\nLeave empty to use Nova's."),
            Settings.Get("discord.clientId", ""));
        if (id == null) return;
        id = id.Trim();
        if (id.Length > 0 && !IsDiscordId(id))
        {
            MessageBox.Show(this, L.T("Cet identifiant n'a pas l'air valide : c'est un nombre d'environ 18 chiffres.",
                    "This ID doesn't look valid: it should be a number of about 18 digits."),
                "Discord Rich Presence", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        Settings.Set("discord.clientId", id);
        ApplyDiscord();
    }

    private FormWindowState lastState = (FormWindowState)(-1);

    private void OnWindowStateMaybeChanged()
    {
        if (WindowState == lastState) return;
        lastState = WindowState;
        UpdateChrome();
        SendWindowState();
    }

    private void SendWindowState() =>
        SendToPage("window:state", new { maximized = WindowState == FormWindowState.Maximized, fullscreen });

    /// <summary>Le menu de l'appli en menu contextuel (bouton ⋯ des barres de titre, clic droit).</summary>
    private void ShowAppMenu()
    {
        var cms = new ContextMenuStrip();
        menuTarget = cms;
        try { BuildMenuItems(); } finally { menuTarget = menu; }
        cms.Closed += (_, _) => BeginInvoke(cms.Dispose);
        cms.Show(Cursor.Position);
    }

    private void ToggleMenuBar()
    {
        menu.Visible = !menu.Visible;
        Settings.Set("menuBar", menu.Visible);
    }

    private void OnFormClosing(object? sender, FormClosingEventArgs e)
    {
        SaveBounds();
        if (!quitting && e.CloseReason == CloseReason.UserClosing && Settings.Get("closeToTray", true))
        {
            e.Cancel = true;
            Hide();
            return;
        }
        hotkeys?.Dispose();
        themeWatcher?.Dispose();
        discord?.Dispose();
        tray.Visible = false;
        tray.Dispose();
        Settings.Flush();
    }

    private void Quit()
    {
        quitting = true;
        Close();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        Native.StyleWindow(Handle);
        Native.RefreshFrame(Handle); // applique la suppression de la barre de titre système
        hotkeys?.Dispose();
        hotkeys = new Hotkeys(Handle);
        ApplyHotkeys();
    }

    protected override void WndProc(ref Message m)
    {
        switch (m.Msg)
        {
            case Hotkeys.WM_HOTKEY when hotkeys?.Handle((int)m.WParam) == true:
                return;

            // Pas de barre de titre Windows : la zone cliente occupe tout le haut de la fenêtre.
            // On laisse Windows calculer les bords (redimensionnement, ombre, ancrage), puis on récupère le haut.
            case Native.WM_NCCALCSIZE when m.WParam != IntPtr.Zero && FormBorderStyle == FormBorderStyle.Sizable:
            {
                var p = System.Runtime.InteropServices.Marshal.PtrToStructure<Native.NCCALCSIZE_PARAMS>(m.LParam);
                var top = p.rgrc0.top;
                base.WndProc(ref m);
                p = System.Runtime.InteropServices.Marshal.PtrToStructure<Native.NCCALCSIZE_PARAMS>(m.LParam);
                p.rgrc0.top = top + (WindowState == FormWindowState.Maximized ? Native.MaximizedFrame(Handle) : 0);
                System.Runtime.InteropServices.Marshal.StructureToPtr(p, m.LParam, false);
                m.Result = IntPtr.Zero;
                return;
            }

            // Bande fine en haut (quand la page dessine la barre) : redimensionnement vertical.
            case Native.WM_NCHITTEST:
            {
                base.WndProc(ref m);
                if ((int)m.Result == Native.HTCLIENT && Padding.Top > 0)
                {
                    var pt = PointToClient(new Point((short)(m.LParam.ToInt64() & 0xFFFF), (short)((m.LParam.ToInt64() >> 16) & 0xFFFF)));
                    if (pt.Y < Padding.Top) m.Result = Native.TopEdgeHit(pt.X, ClientSize.Width, LogicalToDeviceUnits(12));
                }
                return;
            }
        }
        base.WndProc(ref m);
    }

    // Les touches arrivent ici même quand la page a le focus (WebView2 transmet les raccourcis).
    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        switch (keyData)
        {
            case Keys.F10: ToggleMenuBar(); return true;
            case Keys.F11: SetFullscreen(!fullscreen); return true;
            case Keys.F12: Core?.OpenDevToolsWindow(); return true;
            case Keys.Control | Keys.Shift | Keys.R: ReloadPlugins(); return true;
            case Keys.Control | Keys.D0: web.ZoomFactor = 1.0; return true;
        }
        return base.ProcessCmdKey(ref msg, keyData);
    }

    private void ApplyHotkeys()
    {
        if (hotkeys == null) return;
        hotkeys.Clear();
        var keys = Settings.Get<Dictionary<string, string>?>("hotkeys", null) ?? [];
        foreach (var (name, accel) in DefaultHotkeys) keys.TryAdd(name, accel);
        Settings.Set("hotkeys", keys); // visible et modifiable dans settings.json
        if (!Settings.Get("features.hotkeys", true)) return;

        var actions = new Dictionary<string, Action>
        {
            ["playPause"] = PlayPause,
            ["next"] = Next,
            ["previous"] = Previous,
            ["show"] = ToggleWindow,
        };
        foreach (var (name, accel) in keys)
            if (actions.TryGetValue(name, out var action) && !string.IsNullOrWhiteSpace(accel))
                hotkeys.Register(accel, action);
    }

    // ------------------------------------------------------------------ zone de notification

    private void SetupTray()
    {
        tray.Icon = AppIcon.Get(32);
        tray.Text = "Nova";
        BuildTrayMenu();
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) ToggleWindow(); };
        tray.BalloonTipClicked += (_, _) => ShowFromOutside();
        tray.Visible = true;
    }

    private void BuildTrayMenu()
    {
        var old = tray.ContextMenuStrip;
        var m = new ContextMenuStrip();
        m.Items.Add(L.T("Lecture / Pause", "Play / Pause"), null, (_, _) => PlayPause());
        m.Items.Add(L.T("Suivant", "Next"), null, (_, _) => Next());
        m.Items.Add(L.T("Précédent", "Previous"), null, (_, _) => Previous());
        m.Items.Add(new ToolStripSeparator());
        m.Items.Add(L.T("Afficher", "Show"), null, (_, _) => ShowFromOutside());
        m.Items.Add(L.T("Quitter", "Quit"), null, (_, _) => Quit());
        tray.ContextMenuStrip = m;
        old?.Dispose();
    }

    /// <summary>Change la langue de l'appli et de la page, sans redémarrer.</summary>
    private void SetLanguage(string value)
    {
        Settings.Set("language", value);
        BuildMenu();
        BuildTrayMenu();
        titleBar.ApplyLanguage();
        SendToPage("launcher:lang", L.Code);
        discord?.SetActivity(DiscordRpc.BuildListening(lastNowPlaying)); // libellé du bouton Discord
    }

    // ------------------------------------------------------------------ menu

    private async void ReloadPlugins()
    {
        try
        {
            Plugins.Discover();
            await RegisterScriptsAsync();
            BuildMenu();
            Core?.Reload();
        }
        catch (Exception ex) { Log.Error("plugins", ex); }
    }

    private void SetTheme(string? id)
    {
        Settings.Set("theme", id);
        PushStyles();
        BuildMenu();
    }

    private void SetAppearance(string value)
    {
        Settings.Set("appearance", value);
        if (Core != null) Core.Profile.PreferredColorScheme = ColorScheme(value);
        BuildMenu();
    }

    private static CoreWebView2PreferredColorScheme ColorScheme(string value) => value switch
    {
        "dark" => CoreWebView2PreferredColorScheme.Dark,
        "light" => CoreWebView2PreferredColorScheme.Light,
        _ => CoreWebView2PreferredColorScheme.Auto,
    };

    // Différé : on ne vide pas le menu pendant qu'un de ses clics est en cours de traitement.
    private void BuildMenu()
    {
        if (IsHandleCreated) BeginInvoke(BuildMenuNow);
        else BuildMenuNow();
    }

    private void BuildMenuNow()
    {
        menu.SuspendLayout();
        menu.Items.Clear();
        BuildMenuItems();
        menu.ResumeLayout();
    }

    /// <summary>Remplit menuTarget (barre de menus F10 ou menu contextuel ⋯).</summary>
    private void BuildMenuItems()
    {
        var ctrlShift = L.T("Ctrl+Maj+R", "Ctrl+Shift+R");

        var launcher = TopMenu("Nova");
        var v = typeof(MainForm).Assembly.GetName().Version;
        Item(launcher, L.T($"Nova v{v?.ToString(3)} — nouveautés et mises à jour", $"Nova v{v?.ToString(3)} — what's new and updates"),
            () => OpenExternal("https://github.com/Alewxxx/nova-music/releases"));
        Sep(launcher);
        Item(launcher, L.T("Page de démarrage", "Start page"), () => Core?.Navigate(StartUrl));
        Item(launcher, L.T("Recharger la page", "Reload page"), () => Core?.Reload(), "Ctrl+R");
        Item(launcher, L.T("Recharger plugins et thèmes", "Reload plugins and themes"), ReloadPlugins, ctrlShift);
        Sep(launcher);
        Check(launcher, L.T("Réduire dans la zone de notification à la fermeture", "Minimize to the notification area on close"),
            Settings.Get("closeToTray", true), v => Settings.Set("closeToTray", v));
        Check(launcher, L.T("Toujours au premier plan", "Always on top"), TopMost, v => { Settings.Set("window.alwaysOnTop", v); TopMost = v; });
        Check(launcher, L.T("Lancer au démarrage de Windows", "Start with Windows"), GetOpenAtLogin(), SetOpenAtLogin);
        Sep(launcher);
        Item(launcher, L.T("Ouvrir le dossier de données", "Open data folder"), () => OpenPath(Paths.UserData));
        Item(launcher, L.T("Ouvrir le journal (launcher.log)", "Open log (launcher.log)"), () => OpenPath(Paths.LogFile));
        Item(launcher, L.T("Outils de développement", "Developer tools"), () => Core?.OpenDevToolsWindow(), "F12");
        Sep(launcher);
        Item(launcher, L.T("Quitter", "Quit"), Quit);

        var view = TopMenu(L.T("Affichage", "View"));
        var language = Sub(view, "Langue / Language");
        foreach (var (value, label) in new[] { ("auto", L.T("Comme Windows", "Same as Windows")), ("fr", "Français"), ("en", "English") })
            Radio(language, label, L.Setting == value, () => SetLanguage(value));
        var appearance = Sub(view, L.T("Apparence", "Appearance"));
        var currentAppearance = Settings.Get("appearance", "system");
        foreach (var (value, label) in new[] { ("system", L.T("Comme Windows", "Same as Windows")), ("dark", L.T("Sombre", "Dark")), ("light", L.T("Clair", "Light")) })
            Radio(appearance, label, currentAppearance == value, () => SetAppearance(value));
        Sep(view);
        Item(view, L.T("Zoom avant", "Zoom in"), () => web.ZoomFactor = Math.Min(3, web.ZoomFactor + 0.1), L.T("Ctrl+molette", "Ctrl+wheel"));
        Item(view, L.T("Zoom arrière", "Zoom out"), () => web.ZoomFactor = Math.Max(0.3, web.ZoomFactor - 0.1));
        Item(view, L.T("Taille réelle", "Actual size"), () => web.ZoomFactor = 1.0, "Ctrl+0");
        Sep(view);
        Item(view, L.T("Plein écran", "Full screen"), () => SetFullscreen(!fullscreen), "F11");
        Item(view, L.T("Afficher / masquer la barre de menus", "Show / hide menu bar"), ToggleMenuBar, "F10");

        var themes = TopMenu(L.T("Thèmes", "Themes"));
        var activeTheme = Settings.Get<string?>("theme", null);
        Radio(themes, L.T("Aucun (Apple Music d'origine)", "None (original Apple Music)"), string.IsNullOrEmpty(activeTheme), () => SetTheme(null));
        foreach (var t in Themes.List())
            Radio(themes, t.Name, string.Equals(activeTheme, t.Id, StringComparison.OrdinalIgnoreCase), () => SetTheme(t.Id));
        Sep(themes);
        Item(themes, L.T("Modifier custom.css", "Edit custom.css"), () => OpenPath(Paths.CustomCss));
        Item(themes, L.T("Ouvrir le dossier des thèmes", "Open themes folder"), () => OpenPath(Paths.UserThemes));

        var plugins = TopMenu("Plugins");
        foreach (var p in Plugins.List)
        {
            var item = Check(plugins, p.Name + (p.IsUser ? L.T(" (perso)", " (custom)") : ""), Plugins.IsEnabled(p), v =>
            {
                Plugins.SetEnabled(p.Id, v);
                ReloadPlugins();
            });
            item.ToolTipText = p.Description;
        }
        if (Plugins.List.Count > 0) Sep(plugins);
        Item(plugins, L.T("Ouvrir le dossier des plugins", "Open plugins folder"), () => OpenPath(Paths.UserPlugins));
        Item(plugins, L.T("Recharger les plugins", "Reload plugins"), ReloadPlugins, ctrlShift);

        var features = TopMenu(L.T("Fonctions", "Features"));
        Check(features, L.T("Morceau en cours dans le titre", "Current song in the window title"), Settings.Get("features.nowPlayingTitle", true),
            v => { Settings.Set("features.nowPlayingTitle", v); UpdateTitle(); });
        Check(features, L.T("Notifications de morceau", "Song notifications"), Settings.Get("features.notifications", false),
            v => Settings.Set("features.notifications", v));
        Check(features, L.T("Raccourcis globaux (Ctrl+Alt+P / ← / → / Début)", "Global shortcuts (Ctrl+Alt+P / ← / → / Home)"),
            Settings.Get("features.hotkeys", true), v => { Settings.Set("features.hotkeys", v); ApplyHotkeys(); });
        Item(features, L.T("Modifier les raccourcis (settings.json)", "Edit shortcuts (settings.json)"), () => { Settings.Flush(); OpenPath(Paths.SettingsFile); });
        features.DropDownItems.Add(new ToolStripSeparator());
        Check(features, "Discord Rich Presence", Settings.Get("features.discord", true),
            v => { Settings.Set("features.discord", v); ApplyDiscord(); });
        Item(features, L.T("Application Discord perso (facultatif)…", "Custom Discord application (optional)…"), AskDiscordClientId);

        var nav = TopMenu("Navigation");
        Item(nav, L.T("Précédent", "Back"), () => { if (Core?.CanGoBack == true) Core.GoBack(); }, "Alt+←");
        Item(nav, L.T("Suivant", "Forward"), () => { if (Core?.CanGoForward == true) Core.GoForward(); }, "Alt+→");
    }

    private ToolStripMenuItem TopMenu(string text)
    {
        var item = new ToolStripMenuItem(text);
        menuTarget.Items.Add(item);
        return item;
    }

    private static ToolStripMenuItem Sub(ToolStripMenuItem parent, string text)
    {
        var item = new ToolStripMenuItem(text);
        parent.DropDownItems.Add(item);
        return item;
    }

    private static void Item(ToolStripMenuItem parent, string text, Action action, string? shortcut = null)
    {
        var item = new ToolStripMenuItem(text) { ShortcutKeyDisplayString = shortcut };
        item.Click += (_, _) => action();
        parent.DropDownItems.Add(item);
    }

    private static ToolStripMenuItem Check(ToolStripMenuItem parent, string text, bool value, Action<bool> onChange)
    {
        var item = new ToolStripMenuItem(text) { Checked = value, CheckOnClick = true };
        item.Click += (_, _) => onChange(item.Checked);
        parent.DropDownItems.Add(item);
        return item;
    }

    private static void Radio(ToolStripMenuItem parent, string text, bool selected, Action action)
    {
        var item = new ToolStripMenuItem(text) { Checked = selected };
        item.Click += (_, _) => action();
        parent.DropDownItems.Add(item);
    }

    private static void Sep(ToolStripMenuItem parent) => parent.DropDownItems.Add(new ToolStripSeparator());

    // ------------------------------------------------------------------ utilitaires

    private static bool IsAppleUrl(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var u)
        && u.Scheme == Uri.UriSchemeHttps
        && (u.Host == "apple.com" || u.Host.EndsWith(".apple.com", StringComparison.OrdinalIgnoreCase));

    private static void OpenExternal(string? url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var u)) return;
        if (u.Scheme != Uri.UriSchemeHttp && u.Scheme != Uri.UriSchemeHttps && u.Scheme != Uri.UriSchemeMailto) return;
        try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); }
        catch (Exception ex) { Log.Write($"[lien] {ex.Message}"); }
    }

    private static void OpenPath(string path)
    {
        try { Process.Start(new ProcessStartInfo(path) { UseShellExecute = true }); }
        catch (Exception ex) { Log.Write($"[ouvrir] {path} : {ex.Message}"); }
    }

    private static bool GetOpenAtLogin()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey);
        return key?.GetValue(RunValue) is string;
    }

    private void SetOpenAtLogin(bool on)
    {
        using var key = Registry.CurrentUser.CreateSubKey(RunKey);
        if (on) key.SetValue(RunValue, $"\"{Environment.ProcessPath}\" --hidden");
        else key.DeleteValue(RunValue, false);
        BuildMenu();
    }
}
