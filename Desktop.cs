using System.Diagnostics;
using System.Collections.Concurrent;
using System.Drawing.Imaging;
using System.Management;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using NAudio.CoreAudioApi;

record Entry(string id, string name);
static class Desktop
{
    public static Task<T> Shell<T>(Func<T> f)
    {
        var done = new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
        var thread = new Thread(() => { try { done.SetResult(f()); } catch (Exception ex) { done.SetException(ex); } });
        thread.SetApartmentState(ApartmentState.STA);
        thread.IsBackground = true;
        thread.Start();
        return done.Task;
    }
    // Reuse two STA workers instead of creating a thread for each library icon.
    static readonly Lazy<BlockingCollection<Action>> workers = new(() =>
    {
        var jobs = new BlockingCollection<Action>();
        for (int i = 0; i < 2; i++)
        {
            var worker = new Thread(() => { foreach (var job in jobs.GetConsumingEnumerable()) job(); }) { IsBackground = true };
            worker.SetApartmentState(ApartmentState.STA);
            worker.Start();
        }
        return jobs;
    });
    public static Task<byte[]?> IconAsync(string id)
    {
        var result = new TaskCompletionSource<byte[]?>(TaskCreationOptions.RunContinuationsAsynchronously);
        workers.Value.Add(() => { try { result.SetResult(Icon(id)); } catch { result.SetResult(null); } });
        return result.Task;
    }
    static dynamic Folder()
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")!)!;
        return shell.NameSpace("shell:AppsFolder");
    }
    public static Entry[] Scan()
    {
        var list = new List<Entry>();
        dynamic folder = Folder();
        foreach (dynamic item in folder.Items())
        {
            try
            {
                string id = item.Path, name = item.Name;
                if (!string.IsNullOrWhiteSpace(id) && !string.IsNullOrWhiteSpace(name)) list.Add(new(id, name));
            }
            catch (COMException) { }
            finally { Marshal.FinalReleaseComObject(item); }
        }
        return list.DistinctBy(e => e.id).OrderBy(e => e.name).ToArray();
    }
    public static bool Start(string id)
    {
        dynamic item = Folder().ParseName(id);
        if (item == null) return false;
        try
        {
            string? path = null;
            try { path = item.ExtendedProperty("System.Link.TargetParsingPath") as string; } catch (COMException) { }
            if (!WindowActivation.TryShow(id, path)) item.InvokeVerb();
            return true;
        }
        finally { Marshal.FinalReleaseComObject(item); }
    }
    public static bool Open(string id, string target)
    {
        if (id == "files" && WindowActivation.TryShow("!files")) return true;
        if (id == "task" && WindowActivation.TryShow("!task", Path.Combine(Environment.SystemDirectory, "Taskmgr.exe"))) return true;
        Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
        return true;
    }
    public static readonly Dictionary<string, string> Links = new()
    {
        ["files"] = "explorer.exe",
        ["settings"] = "ms-settings:",
        ["wifi"] = "ms-settings:network-wifi",
        ["bluetooth"] = "ms-settings:bluetooth",
        ["airplane"] = "ms-settings:network-airplanemode",
        ["display"] = "ms-settings:display",
        ["audio"] = "ms-settings:sound",
        ["battery"] = "ms-settings:batterysaver",
        ["focus"] = "ms-settings:quiethours",
        ["network"] = "ms-settings:network",
        ["snip"] = "ms-screenclip:",
        ["task"] = "taskmgr.exe",
        ["downloads"] = "shell:Downloads",
        ["documents"] = "shell:Personal",
        ["pictures"] = "shell:My Pictures",
        ["web"] = "https://www.bing.com/",
        ["weatherCredit"] = "https://open-meteo.com/"
    };
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IImageFactory { void GetImage(Size size, uint flags, out IntPtr handle); }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    static extern int SHCreateItemFromParsingName(string path, IntPtr context, ref Guid guid, [MarshalAs(UnmanagedType.Interface)] out IImageFactory item);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    public static byte[]? Icon(string id)
    {
        Guid g = typeof(IImageFactory).GUID;
        if (SHCreateItemFromParsingName(@"shell:AppsFolder\" + id, IntPtr.Zero, ref g, out var factory) != 0) return null;
        IntPtr h = IntPtr.Zero;
        try
        {
            factory.GetImage(new Size(128, 128), 0x105, out h);
            using var bitmap = Image.FromHbitmap(h);
            var data = bitmap.LockBits(new Rectangle(Point.Empty, bitmap.Size), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
            try
            {
                using var img = new Bitmap(bitmap.Width, bitmap.Height, data.Stride, PixelFormat.Format32bppPArgb, data.Scan0);
                using var ms = new MemoryStream();
                img.Save(ms, ImageFormat.Png);
                return ms.ToArray();
            }
            finally { bitmap.UnlockBits(data); }
        }
        finally { if (h != IntPtr.Zero) DeleteObject(h); Marshal.FinalReleaseComObject(factory); }
    }
    [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
    public static void Media(string action)
    {
        byte key = action switch { "next" => 176, "prev" => 177, "play" => 179, _ => 0 };
        if (key > 0) { keybd_event(key, 0, 0, 0); keybd_event(key, 0, 2, 0); }
    }
    static int? brightness;
    static bool checkedDisplay;
    public static void Display(int? value = null)
    {
        try
        {
            using var query = new ManagementObjectSearcher(@"root\wmi", "SELECT * FROM " + (value == null ? "WmiMonitorBrightness" : "WmiMonitorBrightnessMethods"));
            using var rows = query.Get();
            foreach (ManagementObject m in rows) using (m)
                {
                    if (value == null) brightness = Convert.ToInt32(m["CurrentBrightness"]);
                    else { m.InvokeMethod("WmiSetBrightness", new object[] { 1u, (byte)value.Value }); brightness = value; }
                    return;
                }
        }
        catch { }
        brightness = null;
    }
    public static object State(int? volume = null, bool mute = false, bool refresh = false)
    {
        int? vol = null; bool muted = false, online = false, wifi = false;
        try
        {
            using var en = new MMDeviceEnumerator();
            using var device = en.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            var audio = device.AudioEndpointVolume;
            if (volume != null) { audio.MasterVolumeLevelScalar = volume.Value / 100f; audio.Mute = false; }
            if (mute) audio.Mute = !audio.Mute;
            muted = audio.Mute;
            vol = (int)Math.Round(audio.MasterVolumeLevelScalar * 100);
        }
        catch { }
        try
        {
            online = NetworkInterface.GetIsNetworkAvailable();
            wifi = NetworkInterface.GetAllNetworkInterfaces().Any(i => i.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 && i.OperationalStatus == OperationalStatus.Up);
        }
        catch { }
        if (!checkedDisplay || refresh) { Display(); checkedDisplay = true; }
        var power = SystemInformation.PowerStatus;
        int? battery = (power.BatteryChargeStatus.HasFlag(BatteryChargeStatus.NoSystemBattery) || power.BatteryLifePercent > 1 || power.BatteryLifePercent < 0) ? null : (int)Math.Round(power.BatteryLifePercent * 100);
        long total = 0, free = 0;
        try { var drive = new DriveInfo(Path.GetPathRoot(Environment.SystemDirectory)!); total = drive.TotalSize; free = drive.AvailableFreeSpace; } catch { }
        return new { type = "state", vol, muted, online, wifi, brightness, battery, charging = battery != null && power.BatteryChargeStatus.HasFlag(BatteryChargeStatus.Charging), plugged = power.PowerLineStatus == PowerLineStatus.Online, total, free };
    }
}
