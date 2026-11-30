namespace AppleMusicLauncher;

/// <summary>Petite boîte de saisie sombre (une ligne de texte, OK / Annuler).</summary>
internal static class InputDialog
{
    public static string? Show(IWin32Window owner, string title, string prompt, string value)
    {
        using var form = new Form
        {
            Text = title,
            FormBorderStyle = FormBorderStyle.FixedDialog,
            StartPosition = FormStartPosition.CenterParent,
            MinimizeBox = false,
            MaximizeBox = false,
            ShowInTaskbar = false,
            BackColor = Palette.Panel,
            ForeColor = Palette.Text,
            Font = new Font("Segoe UI", 9.5f),
            AutoScaleMode = AutoScaleMode.Dpi,
            ClientSize = new Size(440, 150),
            Icon = AppIcon.Get(32),
        };
        var label = new Label { Text = prompt, Location = new Point(16, 14), Size = new Size(408, 40) };
        var box = new TextBox
        {
            Text = value,
            Location = new Point(16, 60),
            Size = new Size(408, 26),
            BackColor = Palette.Background,
            ForeColor = Palette.Text,
            BorderStyle = BorderStyle.FixedSingle,
        };
        var ok = new Button { Text = "OK", DialogResult = DialogResult.OK, Location = new Point(244, 104), Size = new Size(86, 30), FlatStyle = FlatStyle.Flat, BackColor = Palette.Accent, ForeColor = Palette.Background };
        var cancel = new Button { Text = L.T("Annuler", "Cancel"), DialogResult = DialogResult.Cancel, Location = new Point(338, 104), Size = new Size(86, 30), FlatStyle = FlatStyle.Flat, BackColor = Palette.Hover, ForeColor = Palette.Text };
        ok.FlatAppearance.BorderSize = 0;
        cancel.FlatAppearance.BorderSize = 0;
        form.Controls.AddRange([label, box, ok, cancel]);
        form.AcceptButton = ok;
        form.CancelButton = cancel;
        form.HandleCreated += (_, _) => Native.StyleWindow(form.Handle);
        return form.ShowDialog(owner) == DialogResult.OK ? box.Text : null;
    }
}
