using System.Runtime.InteropServices;

namespace AppleMusicLauncher;

/// <summary>Raccourcis clavier globaux (marchent même fenêtre cachée), ex. "Ctrl+Alt+P".</summary>
internal sealed partial class Hotkeys(IntPtr windowHandle) : IDisposable
{
    public const int WM_HOTKEY = 0x0312;
    private const uint MOD_ALT = 0x1, MOD_CONTROL = 0x2, MOD_SHIFT = 0x4, MOD_WIN = 0x8, MOD_NOREPEAT = 0x4000;

    [LibraryImport("user32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [LibraryImport("user32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool UnregisterHotKey(IntPtr hWnd, int id);

    private readonly Dictionary<int, Action> actions = [];
    private int nextId = 1;

    public bool Register(string accelerator, Action action)
    {
        if (!TryParse(accelerator, out var mods, out var vk))
        {
            Log.Write($"[raccourcis] invalide : \"{accelerator}\"");
            return false;
        }
        var id = nextId++;
        if (!RegisterHotKey(windowHandle, id, mods | MOD_NOREPEAT, vk))
        {
            Log.Write($"[raccourcis] déjà pris par une autre appli : {accelerator}");
            return false;
        }
        actions[id] = action;
        return true;
    }

    public bool Handle(int id)
    {
        if (!actions.TryGetValue(id, out var action)) return false;
        action();
        return true;
    }

    public void Clear()
    {
        foreach (var id in actions.Keys) UnregisterHotKey(windowHandle, id);
        actions.Clear();
    }

    public void Dispose() => Clear();

    private static bool TryParse(string text, out uint mods, out uint vk)
    {
        mods = 0;
        vk = 0;
        foreach (var raw in text.Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            switch (raw.ToLowerInvariant())
            {
                case "ctrl" or "control": mods |= MOD_CONTROL; break;
                case "alt": mods |= MOD_ALT; break;
                case "shift" or "maj": mods |= MOD_SHIFT; break;
                case "win": mods |= MOD_WIN; break;
                default:
                    var name = raw.Length == 1 && char.IsDigit(raw[0]) ? "D" + raw : raw;
                    if (!Enum.TryParse<Keys>(name, true, out var key)) return false;
                    vk = (uint)key;
                    break;
            }
        }
        return vk != 0;
    }
}
