using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Collections.Concurrent;
using System.Drawing.Imaging;

class Home : Form
{
    const string Origin = "https://lumipad.local/";
    readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(16, 24, 54) };
    readonly ConcurrentDictionary<string, byte[]> icons = new();
    readonly SemaphoreSlim hardware = new(1);
    HashSet<string> ids = new();
    bool busy, full;
    Task<Entry[]>? preload;
    Rectangle previous;
    DateTime scanned;
    CoreWebView2 Web => view.CoreWebView2;
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Home());
    }
    Home()
    {
        Text = "LumiPad"; BackColor = view.DefaultBackgroundColor;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        var size = Screen.PrimaryScreen!.WorkingArea.Size;
        ClientSize = new Size(Math.Min(1440, (int)(size.Width * .91)), Math.Min(950, (int)(size.Height * .91)));
        MinimumSize = new Size(690, 540);
        Controls.Add(view);
        Shown += Init;
        Activated += async (_, _) => { if (view.CoreWebView2 != null && scanned != default && (DateTime.Now - scanned).TotalSeconds > 60) await Scan(); };
    }
    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        if (!full) FullScreen();
    }
    void Post(object o) { if (!IsDisposed && view.CoreWebView2 != null) Web.PostWebMessageAsJson(JsonSerializer.Serialize(o)); }
    void Toast(string message) => Post(new { type = "toast", message });
    async void Init(object? sender, EventArgs args)
    {
        try
        {
            preload = Desktop.Shell(Desktop.Scan);
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LumiPad", "WebView");
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            await view.EnsureCoreWebView2Async(env);
            Web.Settings.AreDefaultContextMenusEnabled = false;
            Web.Settings.AreDevToolsEnabled = false;
            Web.Settings.AreBrowserAcceleratorKeysEnabled = false;
            Web.Settings.IsZoomControlEnabled = false;
            Web.Settings.IsPinchZoomEnabled = false;
            Web.Settings.IsStatusBarEnabled = false;
            Web.Settings.AreHostObjectsAllowed = false;
            view.AllowExternalDrop = false;
            Web.NavigationStarting += (_, e) => e.Cancel = e.Uri != Origin;
            Web.NewWindowRequested += (_, e) => e.Handled = true;
            Web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            Web.AddWebResourceRequestedFilter(Origin + "*", CoreWebView2WebResourceContext.All);
            Web.WebResourceRequested += (_, e) =>
            {
                var key = new Uri(e.Request.Uri).AbsolutePath.TrimStart('/');
                if (key == "") key = "index.html";
                var mime = Path.GetExtension(key) switch { ".html" => "text/html; charset=utf-8", ".css" => "text/css", ".js" => "text/javascript", ".jpg" => "image/jpeg", _ => "image/png" };
                Stream? data = null;
                if (key.StartsWith("icon/"))
                {
                    var id = Uri.UnescapeDataString(key[5..]);
                    if (icons.TryGetValue(id, out var raw)) data = new MemoryStream(raw);
                    else if (ids.Contains(id))
                    {
                        var def = e.GetDeferral();
                        RespondIcon(id, e, def);
                        return;
                    }
                }
                else data = Assembly.GetExecutingAssembly().GetManifestResourceStream(key);
                e.Response = env.CreateWebResourceResponse(data, data == null ? 404 : 200, data == null ? "Not Found" : "OK", "Content-Type: " + mime);
            };
            Web.WebMessageReceived += Receive;
            Web.Navigate(Origin);
            Microsoft.Win32.SystemEvents.PowerModeChanged += PowerChanged;
            FormClosed += (_, _) => Microsoft.Win32.SystemEvents.PowerModeChanged -= PowerChanged;
        }
        catch (Exception ex)
        {
            MessageBox.Show("WebView2 の起動に失敗しました。\n" + ex.Message, "LumiPad");
            Close();
        }
    }
    readonly Dictionary<string, Task<byte[]?>> pendingIcons = new();
    async void RespondIcon(string id, CoreWebView2WebResourceRequestedEventArgs e, CoreWebView2Deferral def)
    {
        if (!pendingIcons.TryGetValue(id, out var pending)) pendingIcons[id] = pending = Desktop.IconAsync(id);
        try
        {
            byte[]? data = await pending;
            if (data != null) icons[id] = data;
            if (!IsDisposed) e.Response = Web.Environment.CreateWebResourceResponse(data == null ? null : new MemoryStream(data), data == null ? 404 : 200, "Icon", "Content-Type: image/png\r\nCache-Control: private, max-age=3600");
        }
        catch { }
        finally { pendingIcons.Remove(id); if (!IsDisposed) def.Complete(); }
    }
    async Task Scan()
    {
        if (busy) return;
        busy = true;
        try
        {
            var work = preload ?? Desktop.Shell(Desktop.Scan);
            preload = null;
            var list = await work;
            ids = list.Select(x => x.id).ToHashSet();
            scanned = DateTime.Now;
            Post(new { type = "apps", list });
        }
        catch
        {
            Post(new { type = "apps", list = Array.Empty<Entry>() });
            Toast("アプリを取得できませんでした。ライブラリから再読み込みしてください。");
        }
        finally { busy = false; }
    }
    void PowerChanged(object sender, Microsoft.Win32.PowerModeChangedEventArgs e)
    {
        if (!IsDisposed && IsHandleCreated) BeginInvoke(() => Post(new { type = "powerChanged" }));
    }
    void FullScreen()
    {
        if (!full)
        {
            previous = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            var screen = Screen.FromControl(this);
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen.Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = previous;
        }
        full = !full;
        Post(new { type = "full", full });
    }
    async void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != Origin) return;
        try
        {
            using var json = JsonDocument.Parse(e.WebMessageAsJson);
            var m = json.RootElement;
            var op = m.GetProperty("op").GetString();
            string id = m.TryGetProperty("id", out var s) ? s.GetString() ?? "" : "";
            switch (op)
            {
                case "scan": Post(new { type = "full", full }); await Scan(); break;
                case "start":
                    if (!ids.Contains(id) || !await Desktop.Shell(() => Desktop.Start(id))) Toast("アプリを起動できませんでした");
                    break;
                case "open": if (Desktop.Links.TryGetValue(id, out var link)) await Desktop.Shell(() => Desktop.Open(id, link)); break;
                case "media": Desktop.Media(id); break;
                case "full": FullScreen(); break;
                case "minimize": WindowState = FormWindowState.Minimized; break;
                case "exit": Close(); break;
                case "bell": System.Media.SystemSounds.Asterisk.Play(); break;
                case "picture":
                    using (var dlg = new OpenFileDialog { Filter = "画像|*.png;*.jpg;*.jpeg;*.bmp", Title = "画像を選択" })
                    {
                        if (dlg.ShowDialog(this) != DialogResult.OK) return;
                        using var src = Image.FromFile(dlg.FileName);
                        var k = Math.Min(1, 2304.0 / Math.Max(src.Width, src.Height));
                        using var img = new Bitmap(src, Math.Max(1, (int)(src.Width * k)), Math.Max(1, (int)(src.Height * k)));
                        using var stream = new MemoryStream();
                        img.Save(stream, ImageFormat.Jpeg);
                        Post(new { type = "picture", id, src = "data:image/jpeg;base64," + Convert.ToBase64String(stream.ToArray()) });
                    }
                    break;
                case "outputs":
                case "output":
                    await hardware.WaitAsync();
                    try
                    {
                        Post(await Task.Run(() => SoundOutput.Query(op == "output" ? id : null)));
                        if (op == "output") Post(await Task.Run(() => Desktop.State()));
                    }
                    finally { hardware.Release(); }
                    break;
                case "state":
                case "volume":
                case "mute":
                case "light":
                    int val = m.TryGetProperty("value", out var v) ? Math.Clamp(v.GetInt32(), 0, 100) : 0;
                    await hardware.WaitAsync();
                    try
                    {
                        Post(await Task.Run(() =>
                        {
                            if (op == "light") Desktop.Display(Math.Max(1, val));
                            return Desktop.State(op == "volume" ? val : null, op == "mute", id == "refresh");
                        }));
                    }
                    finally { hardware.Release(); }
                    break;
            }
        }
        catch { Toast("操作を完了できませんでした"); }
    }
}
