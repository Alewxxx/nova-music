namespace AppleMusicLauncher;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        // Une seule instance : la 2e se contente de réveiller la 1re.
        using var mutex = new Mutex(true, @"Local\AppleMusicLauncher.Instance", out bool first);
        using var showSignal = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\AppleMusicLauncher.Show");
        if (!first)
        {
            showSignal.Set();
            return;
        }

        Log.Start();
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, e) => Log.Error("UI", e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => Log.Error("fatal", e.ExceptionObject as Exception);

        ApplicationConfiguration.Initialize();
        ToolStripManager.Renderer = new DarkMenuRenderer(); // tous les menus en sombre
        var form = new MainForm(startHidden: args.Contains("--hidden"));

        // Thread qui attend le signal d'une 2e instance.
        var waiter = new Thread(() =>
        {
            while (showSignal.WaitOne())
            {
                if (form.IsDisposed) return;
                try { form.BeginInvoke(form.ShowFromOutside); } catch (InvalidOperationException) { return; }
            }
        }) { IsBackground = true };
        waiter.Start();

        Application.Run(form);
        Settings.Flush();
    }
}
