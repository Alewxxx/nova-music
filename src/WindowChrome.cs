using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

namespace AppleMusicLauncher;

/// <summary>Appels Windows pour la fenêtre sans barre de titre système.</summary>
internal static partial class Native
{
    public const int WM_NCCALCSIZE = 0x0083;
    public const int WM_NCHITTEST = 0x0084;
    public const int WM_NCLBUTTONDOWN = 0x00A1;
    public const int HTCLIENT = 1, HTCAPTION = 2, HTTOP = 12, HTTOPLEFT = 13, HTTOPRIGHT = 14;
    private const int SM_CYFRAME = 33, SM_CXPADDEDBORDER = 92;
    private const uint SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOZORDER = 0x4, SWP_FRAMECHANGED = 0x20;
    private const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20, DWMWA_WINDOW_CORNER_PREFERENCE = 33, DWMWA_BORDER_COLOR = 34;

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int left, top, right, bottom; }

    [StructLayout(LayoutKind.Sequential)]
    public struct NCCALCSIZE_PARAMS
    {
        public RECT rgrc0, rgrc1, rgrc2;
        public IntPtr lppos;
    }

    [LibraryImport("user32.dll")]
    private static partial uint GetDpiForWindow(IntPtr hwnd);

    [LibraryImport("user32.dll")]
    private static partial int GetSystemMetricsForDpi(int index, uint dpi);

    [LibraryImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static partial bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

    [LibraryImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static partial bool ReleaseCapture();

    [LibraryImport("user32.dll", EntryPoint = "SendMessageW")]
    public static partial IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam);

    [LibraryImport("dwmapi.dll")]
    private static partial int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    /// <summary>Hauteur du cadre invisible qu'il faut compenser quand la fenêtre est agrandie.</summary>
    public static int MaximizedFrame(IntPtr hwnd)
    {
        var dpi = GetDpiForWindow(hwnd);
        return GetSystemMetricsForDpi(SM_CYFRAME, dpi) + GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi);
    }

    public static void RefreshFrame(IntPtr hwnd) =>
        SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);

    /// <summary>Bordure sombre, coins arrondis (Windows 11).</summary>
    public static void StyleWindow(IntPtr hwnd)
    {
        int on = 1, round = 2, border = 0x00332A2A; // COLORREF = 0x00BBGGRR
        DwmSetWindowAttribute(hwnd, DWMWA_USE_IMMERSIVE_DARK_MODE, ref on, sizeof(int));
        DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref round, sizeof(int));
        DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, ref border, sizeof(int));
    }

    /// <summary>Démarre un déplacement (HTCAPTION) ou un redimensionnement (HTTOP…) comme si on tenait la vraie barre de titre.</summary>
    public static void BeginNonClientDrag(IntPtr hwnd, int hit)
    {
        ReleaseCapture();
        SendMessage(hwnd, WM_NCLBUTTONDOWN, hit, IntPtr.Zero);
    }

    /// <summary>Résultat de WM_NCHITTEST pour la bande de redimensionnement du haut (coins compris).</summary>
    public static int TopEdgeHit(int x, int width, int corner) =>
        x < corner ? HTTOPLEFT : x > width - corner ? HTTOPRIGHT : HTTOP;
}

/// <summary>Couleurs partagées par la fenêtre, la barre de titre et les menus.</summary>
internal static class Palette
{
    public static readonly Color Background = Color.FromArgb(11, 11, 14);
    public static readonly Color Panel = Color.FromArgb(28, 28, 35);
    public static readonly Color Hover = Color.FromArgb(42, 42, 51);
    public static readonly Color Line = Color.FromArgb(44, 44, 54);
    public static readonly Color Text = Color.FromArgb(240, 240, 244);
    public static readonly Color Dim = Color.FromArgb(142, 142, 155);
    public static readonly Color Accent = Color.FromArgb(215, 255, 60);
    public static readonly Color CloseHover = Color.FromArgb(196, 43, 28);
}

/// <summary>
/// Barre de titre sombre dessinée par le launcher (affichée quand la page ne fournit pas la sienne,
/// par exemple pendant le chargement ou sur l'interface d'Apple). Nova la remplace par sa propre barre.
/// </summary>
internal sealed class TitleBar : Panel
{
    private const int ResizeEdge = 5;
    private readonly Form form;
    private readonly PictureBox icon = new() { SizeMode = PictureBoxSizeMode.Zoom };
    private readonly Label title = new() { AutoSize = false, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };
    private readonly CaptionButton menuBtn = new("", "Menu");
    private readonly CaptionButton minBtn = new("", L.T("Réduire", "Minimize"));
    private readonly CaptionButton maxBtn = new("", L.T("Agrandir", "Maximize"));
    private readonly CaptionButton closeBtn = new("", L.T("Fermer", "Close"), isClose: true);
    private bool maximized;

    public event Action? MenuRequested;

    public TitleBar(Form form)
    {
        this.form = form;
        DoubleBuffered = true;
        BackColor = Palette.Background;
        ForeColor = Palette.Dim;
        Height = 36;
        icon.Image = AppIcon.Get(32).ToBitmap();
        title.ForeColor = Palette.Dim;
        title.Font = new Font("Segoe UI", 9f);
        Controls.AddRange([title, icon, menuBtn, minBtn, maxBtn, closeBtn]);

        menuBtn.Click += (_, _) => MenuRequested?.Invoke();
        minBtn.Click += (_, _) => form.WindowState = FormWindowState.Minimized;
        maxBtn.Click += (_, _) => ToggleMaximize();
        closeBtn.Click += (_, _) => form.Close();

        foreach (Control c in new Control[] { this, title, icon })
        {
            c.MouseDown += OnDragMouseDown;
            c.MouseMove += OnDragMouseMove;
            c.DoubleClick += (_, _) => ToggleMaximize();
        }
    }

    public void SetTitle(string text) => title.Text = text;

    public void SetMaximized(bool value)
    {
        maximized = value;
        maxBtn.Glyph = maximized ? "" : "";
        maxBtn.TooltipText = maximized ? L.T("Restaurer", "Restore") : L.T("Agrandir", "Maximize");
    }

    /// <summary>Remet les infobulles dans la langue courante.</summary>
    public void ApplyLanguage()
    {
        minBtn.TooltipText = L.T("Réduire", "Minimize");
        closeBtn.TooltipText = L.T("Fermer", "Close");
        SetMaximized(maximized);
    }

    private void ToggleMaximize() =>
        form.WindowState = form.WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;

    protected override void OnLayout(LayoutEventArgs e)
    {
        base.OnLayout(e);
        var h = Height;
        var bw = LogicalToDeviceUnits(46);
        var x = Width;
        foreach (var b in new[] { closeBtn, maxBtn, minBtn, menuBtn })
        {
            x -= bw;
            b.Bounds = new Rectangle(x, 0, bw, h);
        }
        var iconSize = LogicalToDeviceUnits(18);
        icon.Bounds = new Rectangle(LogicalToDeviceUnits(12), (h - iconSize) / 2, iconSize, iconSize);
        var tx = icon.Right + LogicalToDeviceUnits(10);
        title.Bounds = new Rectangle(tx, 0, Math.Max(0, x - tx - 8), h);
    }

    private bool InTopEdge(Control c, Point p) =>
        form.WindowState == FormWindowState.Normal && c.PointToScreen(p).Y - PointToScreen(Point.Empty).Y < ResizeEdge;

    private void OnDragMouseDown(object? sender, MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Right)
        {
            MenuRequested?.Invoke();
            return;
        }
        if (e.Button != MouseButtons.Left || e.Clicks > 1) return;
        var c = (Control)sender!;
        Native.BeginNonClientDrag(form.Handle, InTopEdge(c, e.Location) ? Native.HTTOP : Native.HTCAPTION);
    }

    private void OnDragMouseMove(object? sender, MouseEventArgs e)
    {
        var c = (Control)sender!;
        c.Cursor = InTopEdge(c, e.Location) ? Cursors.SizeNS : Cursors.Default;
    }
}

/// <summary>Bouton de barre de titre façon Windows 11 (icônes Segoe Fluent / MDL2).</summary>
internal sealed class CaptionButton : Control
{
    private static readonly string GlyphFont =
        FontFamily.Families.Any(f => f.Name == "Segoe Fluent Icons") ? "Segoe Fluent Icons" : "Segoe MDL2 Assets";

    private readonly bool isClose;
    private readonly ToolTip tip = new();
    private bool hover;
    private string glyph;

    public CaptionButton(string glyph, string tooltip, bool isClose = false)
    {
        this.glyph = glyph;
        this.isClose = isClose;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint, true);
        Font = new Font(GlyphFont, 7.5f);
        tip.SetToolTip(this, tooltip);
    }

    [System.ComponentModel.DesignerSerializationVisibility(System.ComponentModel.DesignerSerializationVisibility.Hidden)]
    public string Glyph
    {
        get => glyph;
        set { glyph = value; Invalidate(); }
    }

    [System.ComponentModel.DesignerSerializationVisibility(System.ComponentModel.DesignerSerializationVisibility.Hidden)]
    public string TooltipText
    {
        set => tip.SetToolTip(this, value);
    }

    protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
    protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }

    protected override void OnPaint(PaintEventArgs e)
    {
        var bg = hover ? (isClose ? Palette.CloseHover : Palette.Hover) : Palette.Background;
        e.Graphics.Clear(bg);
        var fg = hover ? Color.White : Palette.Text;
        TextRenderer.DrawText(e.Graphics, glyph, Font, ClientRectangle, fg,
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
    }
}

/// <summary>Rendu sombre pour tous les menus (barre de menus, menu contextuel, zone de notification).</summary>
internal sealed class DarkMenuRenderer() : ToolStripProfessionalRenderer(new DarkColors())
{
    protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
    {
        e.TextColor = e.Item.Enabled ? Palette.Text : Palette.Dim;
        base.OnRenderItemText(e);
    }

    protected override void OnRenderArrow(ToolStripArrowRenderEventArgs e)
    {
        e.ArrowColor = Palette.Dim;
        base.OnRenderArrow(e);
    }

    protected override void OnRenderItemCheck(ToolStripItemImageRenderEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        var r = e.ImageRectangle;
        using var pen = new Pen(Palette.Accent, Math.Max(2f, r.Height / 8f)) { StartCap = LineCap.Round, EndCap = LineCap.Round };
        g.DrawLines(pen, [
            new PointF(r.Left + r.Width * 0.22f, r.Top + r.Height * 0.52f),
            new PointF(r.Left + r.Width * 0.42f, r.Top + r.Height * 0.72f),
            new PointF(r.Left + r.Width * 0.78f, r.Top + r.Height * 0.30f),
        ]);
    }

    private sealed class DarkColors : ProfessionalColorTable
    {
        public override Color ToolStripDropDownBackground => Palette.Panel;
        public override Color ImageMarginGradientBegin => Palette.Panel;
        public override Color ImageMarginGradientMiddle => Palette.Panel;
        public override Color ImageMarginGradientEnd => Palette.Panel;
        public override Color MenuBorder => Palette.Line;
        public override Color MenuItemBorder => Palette.Hover;
        public override Color MenuItemSelected => Palette.Hover;
        public override Color MenuItemSelectedGradientBegin => Palette.Hover;
        public override Color MenuItemSelectedGradientEnd => Palette.Hover;
        public override Color MenuItemPressedGradientBegin => Palette.Hover;
        public override Color MenuItemPressedGradientMiddle => Palette.Hover;
        public override Color MenuItemPressedGradientEnd => Palette.Hover;
        public override Color MenuStripGradientBegin => Palette.Background;
        public override Color MenuStripGradientEnd => Palette.Background;
        public override Color SeparatorDark => Palette.Line;
        public override Color SeparatorLight => Palette.Line;
        public override Color CheckBackground => Color.Transparent;
        public override Color CheckSelectedBackground => Color.Transparent;
        public override Color CheckPressedBackground => Color.Transparent;
        public override Color ToolStripBorder => Palette.Background;
    }
}
