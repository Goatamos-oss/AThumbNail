// First launch installs a stable copy for this user only. The download can
// then be moved or deleted. Never alter Windows' protected default choices.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Win32;

internal sealed class DesktopIntegration {
    internal const string Extension = ".athumb";
    const string ProgId = "AThumbNail.Project", Product = "AThumbNail";
    const string Settings = @"Software\AThumbNail\Desktop";
    const string Capabilities = @"Software\AThumbNail\Capabilities";
    const string RegistryApps = @"Software\RegisteredApplications";
    const string Classes = @"Software\Classes\";
    const string Application = Classes + @"Applications\AThumbNail.exe";
    const string Kind = Classes + ProgId;
    const string Suffix = Classes + Extension;
    const string Label = "AThumbNail 封面工程";
    readonly RegistryKey user, merged;
    readonly string source, desktop, commonDesktop, version;
    readonly bool notify;
    internal readonly string Destination;
    internal string State { get; private set; }

    internal DesktopIntegration(string executable, string folder, string desktopFolder, string sharedDesktop,
                                RegistryKey registry, RegistryKey mergedTypes, bool shell) {
        source = Path.GetFullPath(executable);
        Destination = Path.Combine(folder, "AThumbNail.exe");
        desktop = desktopFolder;
        commonDesktop = sharedDesktop;
        user = registry;
        merged = mergedTypes;
        notify = shell;
        version = typeof(DesktopIntegration).Assembly.GetName().Version.ToString();
        State = "pending";
    }
    internal static DesktopIntegration ForUser() {
        return new DesktopIntegration(System.Windows.Forms.Application.ExecutablePath,
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Product),
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory),
            Registry.CurrentUser, Registry.ClassesRoot, true);
    }
    static bool Same(string a, string b) {
        return String.Equals(a, b, StringComparison.OrdinalIgnoreCase);
    }
    static string Read(RegistryKey root, string path, string key) {
        using (var sub = root.OpenSubKey(path)) {
            return sub == null ? null : sub.GetValue(key) as string;
        }
    }
    string Get(string path, string name) { return Read(user, path, name); }
    void Set(string path, string name, string value) {
        using (var sub = user.CreateSubKey(path)) {
            if ((sub.GetValue(name) as string) != value) sub.SetValue(name, value, RegistryValueKind.String);
        }
    }
    // Remove only our exact values. Other Open With entries and overrides stay intact.
    void Forget(string path, string name, string expected) {
        using (var sub = user.OpenSubKey(path, true)) {
            if (sub != null && (sub.GetValue(name) as string) == expected) sub.DeleteValue(name, false);
        }
    }
    static string Digest(string path) {
        using (var input = File.OpenRead(path))
        using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "");
    }
    void EnsureCopy() {
        string folder = Path.GetDirectoryName(Destination);
        Directory.CreateDirectory(folder);
        if ((File.GetAttributes(folder) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("程序目录不可用");
        bool present = File.Exists(Destination);
        if (present && (File.GetAttributes(Destination) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("程序位置已被占用");
        string hash = Digest(source);
        if (present && !Same(source, Destination)) {
            string current = Digest(Destination);
            if (current == hash) {
                Set(Settings, "SHA256", hash);
                return;
            }
            if (current != Get(Settings, "SHA256"))
                throw new IOException("程序位置已被其他文件占用");
        }
        if (!Same(source, Destination)) {
            string pending = Path.Combine(folder, "AThumbNail-" + Guid.NewGuid().ToString("N") + ".tmp");
            try {
                File.Copy(source, pending, false);
                if (hash != Digest(pending)) throw new IOException("本机程序副本校验失败");
                if (present) File.Replace(pending, Destination, null);
                else File.Move(pending, Destination);
            } finally {
                if (File.Exists(pending)) File.Delete(pending);
            }
        }
        Set(Settings, "SHA256", hash);
    }
    string Command { get { return "\"" + Destination + "\" \"%1\""; } }
    string Icon { get { return "\"" + Destination + "\",0"; } }
    void Association(bool add) {
        Action<string, string, string> write = Set;
        if (!add) write = Forget;
        write(Kind, "", Label);
        write(Kind + @"\DefaultIcon", "", Icon);
        write(Kind + @"\shell\open\command", "", Command);
        write(Application, "FriendlyAppName", Product);
        write(Application + @"\SupportedTypes", Extension, "");
        write(Application + @"\shell\open\command", "", Command);
        write(Capabilities, "ApplicationName", Product);
        write(Capabilities, "ApplicationIcon", Icon);
        write(Capabilities, "ApplicationDescription", "制作 Minecraft 视频封面，打开和编辑 AThumbNail 工程。");
        write(Capabilities + @"\FileAssociations", Extension, ProgId);
        write(RegistryApps, Product, Capabilities);
        if (add) {
            // A new, unclaimed extension can point to our ProgID. Windows
            // remains responsible for the user's personal default app.
            if (String.IsNullOrEmpty(Get(Suffix, "")) && String.IsNullOrEmpty(Read(merged, Extension, "")))
                Set(Suffix, "", ProgId);
            using (var ids = user.CreateSubKey(Suffix + @"\OpenWithProgids"))
                ids.SetValue(ProgId, new byte[0], RegistryValueKind.None);
        } else {
            Forget(Suffix, "", ProgId);
            using (var ids = user.OpenSubKey(Suffix + @"\OpenWithProgids", true))
                if (ids != null) ids.DeleteValue(ProgId, false);
        }
        if (notify) SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
    }
    static readonly string[] Names = { "AThumbNail.lnk", "AThumbNail (封面编辑器).lnk" };
    string ExistingLink() {
        if (String.IsNullOrEmpty(desktop)) return null;
        foreach (string name in Names) {
            string file = Path.Combine(desktop, name);
            if (File.Exists(file) && Shortcut.BelongsTo(file, Destination)) return file;
        }
        return null;
    }
    void CreateShortcut() {
        if (String.IsNullOrEmpty(desktop) || !Directory.Exists(desktop)) throw new IOException("无法访问桌面");
        if (ExistingLink() != null) return;
        foreach (string name in Names) {
            string path = Path.Combine(desktop, name);
            if (File.Exists(path) || Directory.Exists(path) ||
                (!String.IsNullOrEmpty(commonDesktop) && File.Exists(Path.Combine(commonDesktop, name)))) continue;
            Shortcut.Create(path, Destination);
            return;
        }
        throw new IOException("同名桌面快捷方式已存在");
    }
    internal string Configure(bool repair) {
        try {
            if (!repair && Get(Settings, "Enabled") == "0") return State = "off";
            Version installed;
            bool present = File.Exists(Destination);
            bool known = Version.TryParse(Get(Settings, "Version"), out installed);
            if (present && known && installed > new Version(version)) return State = "newer";
            bool current = present && known && installed.ToString() == version;
            if (!current || repair || Get(Settings, "Enabled") != "1") {
                EnsureCopy();
                Association(true);
                Set(Settings, "Version", version);
                Set(Settings, "Enabled", "1");
            }
            // Deleting a shortcut is intentional. Recreate only on request.
            if (repair || Get(Settings, "ShortcutCreated") != "1") {
                CreateShortcut();
                Set(Settings, "ShortcutCreated", "1");
            }
            return State = "ready";
        } catch (Exception) { return State = "partial"; }
    }
    internal string Remove() {
        try {
            Set(Settings, "Enabled", "0");
            Association(false);
            string shortcut = ExistingLink();
            if (shortcut != null) File.Delete(shortcut);
            return State = "off";
        } catch (Exception) { return State = "partial"; }
    }
    [DllImport("shell32.dll")]
    static extern void SHChangeNotify(int eventId, uint flags, IntPtr item1, IntPtr item2);
}

// Use Shell links, including the redirected Desktop known folder. Never
// invoke a script shell and never replace an unrelated .lnk.
internal static class Shortcut {
    const string Caption = "AThumbNail · 视频封面编辑器";
    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    class ShellLink { }
    [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellLinkW {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int length, IntPtr data, uint flags);
        void GetIDList(out IntPtr pidl);
        void SetIDList(IntPtr pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int length);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int length);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int length);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetHotkey(out short key);
        void SetHotkey(short key);
        void GetShowCmd(out int cmd);
        void SetShowCmd(int cmd);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder icon, int length, out int index);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string icon, int index);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
        void Resolve(IntPtr hwnd, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
    }
    internal static bool BelongsTo(string file, string target) {
        var link = (IShellLinkW)new ShellLink();
        try {
            if ((File.GetAttributes(file) & FileAttributes.ReparsePoint) != 0) return false;
            ((IPersistFile)link).Load(file, 0);
            var path = new StringBuilder(32768);
            var caption = new StringBuilder(300);
            var args = new StringBuilder(300);
            link.GetPath(path, path.Capacity, IntPtr.Zero, 4);
            link.GetDescription(caption, caption.Capacity);
            link.GetArguments(args, args.Capacity);
            return String.Equals(path.ToString(), target, StringComparison.OrdinalIgnoreCase)
                && caption.ToString() == Caption && args.Length == 0;
        } catch (Exception) { return false; }
        finally { Marshal.ReleaseComObject(link); }
    }
    internal static void Create(string file, string target) {
        string temp = Path.Combine(Path.GetDirectoryName(file), "AThumbNail-" + Guid.NewGuid().ToString("N") + ".lnk");
        var link = (IShellLinkW)new ShellLink();
        try {
            link.SetPath(target);
            link.SetDescription(Caption);
            link.SetWorkingDirectory(Path.GetDirectoryName(target));
            link.SetIconLocation(target, 0);
            link.SetShowCmd(1);
            ((IPersistFile)link).Save(temp, true);
            if (!BelongsTo(temp, target)) throw new IOException("快捷方式校验失败");
            File.Move(temp, file);
        } finally {
            Marshal.ReleaseComObject(link);
            if (File.Exists(temp)) File.Delete(temp);
        }
    }
}
