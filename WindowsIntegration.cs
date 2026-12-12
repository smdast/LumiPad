using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using NAudio.CoreAudioApi;

// Keep the communication device independent of the selected media output.
static class SoundOutput
{
    [ComImport, Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPolicyConfig
    {
        // Unused methods preserve the COM vtable up to SetDefaultEndpoint.
        void GetMixFormat(); void GetDeviceFormat(); void ResetDeviceFormat();
        void SetDeviceFormat(); void GetProcessingPeriod(); void SetProcessingPeriod();
        void GetShareMode(); void SetShareMode(); void GetPropertyValue(); void SetPropertyValue();
        void SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, Role role);
    }

    static string? Default(MMDeviceEnumerator en, Role role)
    {
        try { using var device = en.GetDefaultAudioEndpoint(DataFlow.Render, role); return device.ID; }
        catch { return null; }
    }

    public static object Query(string? requested = null)
    {
        var outputs = new List<object>();
        string? current = null, error = null;
        try
        {
            using var en = new MMDeviceEnumerator();
            current = Default(en, Role.Multimedia);
            bool found = false;
            foreach (var device in en.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
                using (device)
                {
                    var id = device.ID;
                    if (id == requested) found = true;
                    outputs.Add(new { id, name = device.FriendlyName });
                }
            if (requested != null)
            {
                if (!found) error = "選択したデバイスが切断されました";
                else
                {
                    var type = Type.GetTypeFromCLSID(new Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9"), true)!;
                    var policy = (IPolicyConfig)Activator.CreateInstance(type)!;
                    var previous = Default(en, Role.Console);
                    try
                    {
                        policy.SetDefaultEndpoint(requested, Role.Console);
                        policy.SetDefaultEndpoint(requested, Role.Multimedia);
                        if (Default(en, Role.Multimedia) != requested) throw new COMException();
                        current = requested;
                    }
                    catch
                    {
                        if (previous != null) policy.SetDefaultEndpoint(previous, Role.Console);
                        if (current != null) policy.SetDefaultEndpoint(current, Role.Multimedia);
                        throw;
                    }
                    finally { Marshal.FinalReleaseComObject(policy); }
                }
            }
        }
        catch { error = "再生デバイスを確認できません。Windows のサウンド設定をご利用ください。"; }
        return new { type = "outputs", outputs, current, error };
    }
}

static class WindowActivation
{
    delegate bool Visitor(IntPtr h, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visitor v, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, Visitor v, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern int GetWindowLongW(IntPtr h, int index);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder name, int length);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int value, int size);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int access, bool inherit, int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder path, ref int size);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)] static extern int GetApplicationUserModelId(IntPtr h, ref uint size, StringBuilder id);
    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore store);
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref Variant value);
    [StructLayout(LayoutKind.Sequential)] struct Key { public Guid guid; public uint pid; }
    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct Variant
    {
        [FieldOffset(0)] public ushort kind;
        [FieldOffset(8)] public IntPtr text;
    }
    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        void GetCount(); void GetAt();
        [PreserveSig] int GetValue(ref Key key, out Variant value);
    }
    static string? WindowAppId(IntPtr hwnd)
    {
        var iid = typeof(IPropertyStore).GUID;
        if (SHGetPropertyStoreForWindow(hwnd, ref iid, out var store) != 0) return null;
        var key = new Key { guid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 5 };
        Variant v = default;
        try
        {
            if (store.GetValue(ref key, out v) == 0 && v.kind == 31) return Marshal.PtrToStringUni(v.text);
            return null;
        }
        finally { PropVariantClear(ref v); Marshal.ReleaseComObject(store); }
    }

    static readonly HashSet<string> SharedHosts = new(StringComparer.OrdinalIgnoreCase){
        "explorer.exe","cmd.exe","rundll32.exe","dllhost.exe","control.exe","powershell.exe","pwsh.exe",
        "python.exe","pythonw.exe","javaw.exe","wscript.exe","msiexec.exe","mmc.exe","ApplicationFrameHost.exe"
    };

    public static bool TryShow(string id, string? path = null)
    {
        bool files = id == "!files";
        if (!files && (string.IsNullOrEmpty(path) || SharedHosts.Contains(Path.GetFileName(path)) ||
            !path.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))) path = null;
        bool Matches(IntPtr hwnd)
        {
            GetWindowThreadProcessId(hwnd, out int pid);
            if (pid == Environment.ProcessId) return false;
            var handle = OpenProcess(0x1000, false, pid);
            if (handle == IntPtr.Zero) return false;
            try
            {
                var name = new StringBuilder(1024);
                uint size = 1024;
                if (GetApplicationUserModelId(handle, ref size, name) == 0 &&
                    string.Equals(name.ToString(), id, StringComparison.OrdinalIgnoreCase)) return true;
                if (path == null) return false;
                int len = 4096;
                name = new StringBuilder(len);
                return QueryFullProcessImageName(handle, 0, name, ref len) &&
                    string.Equals(name.ToString(), path, StringComparison.OrdinalIgnoreCase);
            }
            finally { CloseHandle(handle); }
        }
        IntPtr selected = IntPtr.Zero;
        EnumWindows((h, _) =>
        {
            try
            {
                if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero || (GetWindowLongW(h, -20) & 0x80) != 0) return true;
                if (DwmGetWindowAttribute(h, 14, out int cloaked, 4) == 0 && cloaked != 0) return true;
                var cls = new StringBuilder(256);
                GetClassName(h, cls, cls.Capacity);
                var type = cls.ToString();
                if (type is "Progman" or "WorkerW" or "Shell_TrayWnd" or "Shell_SecondaryTrayWnd") return true;
                bool hit = files ? type == "CabinetWClass" : Matches(h);
                if (!hit && !files && type == "ApplicationFrameWindow")
                {
                    EnumChildWindows(h, (child, unused) => { hit = Matches(child); return !hit; }, IntPtr.Zero);
                }
                if (!hit && !files) hit = string.Equals(WindowAppId(h), id, StringComparison.OrdinalIgnoreCase);
                if (!hit) return true;
                selected = h;
                return false;
            }
            catch { return true; }
        }, IntPtr.Zero);
        if (selected == IntPtr.Zero) return false;
        // SW_MAXIMIZE also restores minimized windows. Fixed-size apps only support restore.
        bool canMaximize = (GetWindowLongW(selected, -16) & 0x10000) != 0;
        if (canMaximize && !IsZoomed(selected)) ShowWindowAsync(selected, 3);
        else if (IsIconic(selected)) ShowWindowAsync(selected, 9);
        SetForegroundWindow(selected);
        return true;
    }
}
