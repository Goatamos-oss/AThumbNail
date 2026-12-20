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
        string hash = Digest(source), current = null;
        if (present && !Same(source, Destination)) {
            current = Digest(Destination);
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
                if (present) {
                    ReplaceManaged(pending, current, hash, null, System.Threading.CancellationToken.None);
                    return;
                }
                File.Move(pending, Destination);
            } finally {
                if (File.Exists(pending)) File.Delete(pending);
            }
        }
        Set(Settings, "SHA256", hash);
    }
    // Updates only replace the managed copy. Project associations and the
    // desktop shortcut both have this permanent target, even if the user
    // initially ran the downloaded EXE from a different folder.
    string installedHash;
    string Retired(string hash) {
        return Path.Combine(Path.GetDirectoryName(Destination), "AThumbNail-" + hash + ".old");
    }
    void CleanupRetired() {
        try {
            string hash = Get(Settings, "Retired");
            if (hash == null || !System.Text.RegularExpressions.Regex.IsMatch(hash, @"\A[A-F0-9]{64}\z")) return;
            string path = Retired(hash);
            if (File.Exists(path)) {
                if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0 || Digest(path) != hash) return;
                File.Delete(path);
            }
            Forget(Settings, "Retired", hash);
        } catch (IOException) { /* Windows releases the mapped old image on exit. */ }
        catch (UnauthorizedAccessException) { }
    }
    static Version ProductVersion(string path) {
        var info = System.Diagnostics.FileVersionInfo.GetVersionInfo(path);
        if (info.ProductName != Product || info.CompanyName != Product)
            throw new InvalidDataException("程序信息不匹配");
        return new Version(info.FileMajorPart, info.FileMinorPart, info.FileBuildPart, info.FilePrivatePart);
    }
    internal bool CanInstall {
        get { return State == "ready" && Get(Settings, "Enabled") == "1" && Get(Settings, "Version") == version; }
    }
    internal void Install(ReleaseFile release, Stream input, System.Threading.CancellationToken cancel) {
        cancel.ThrowIfCancellationRequested();
        if (release == null || !release.IsInstall || input.Length != release.Size || input.Position != 0)
            throw new InvalidDataException("更新文件不完整");
        string dir = Path.GetDirectoryName(Destination);
        if (!CanInstall || !File.Exists(Destination) ||
            ((File.GetAttributes(dir) | File.GetAttributes(Destination)) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("无法更新当前安装");
        string oldHash = Digest(Destination);
        if (oldHash != Get(Settings, "SHA256") || ProductVersion(Destination).ToString() != version)
            throw new IOException("原程序已更改");
        string temp = Path.Combine(dir, "AThumbNail-" + Guid.NewGuid().ToString("N") + ".tmp");
        bool created = false;
        try {
            using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None)) {
                created = true;
                input.CopyTo(output);
                output.Flush(true);
            }
            string hash = Digest(temp);
            if (!Same(hash, release.ExpectedHash)) throw new InvalidDataException("更新校验失败");
            Version next = ProductVersion(temp);
            if (next.ToString(3) != release.VersionText || next <= new Version(version))
                throw new InvalidDataException("版本不匹配");
            ReplaceManaged(temp, oldHash, hash, next, cancel);
            installedHash = hash;
            State = "newer";
        } finally {
            if (created && File.Exists(temp)) File.Delete(temp);
        }
    }
    void ReplaceManaged(string temp, string oldHash, string hash, Version next,
                        System.Threading.CancellationToken cancel) {
        // A null backup lets Windows leave an untracked ~RF*.TMP when the
        // old executable is mapped. Use a known path and verify before cleanup.
        string backup = Retired(oldHash);
        if ((next != null && !CanInstall) || Get(Settings, "SHA256") != oldHash ||
            File.Exists(backup) || Directory.Exists(backup) || Digest(Destination) != oldHash)
            throw new IOException("程序位置已更改");
        cancel.ThrowIfCancellationRequested();
        File.Replace(temp, Destination, backup);
        try {
            if (Digest(Destination) != hash) throw new IOException("写入校验失败");
            Set(Settings, "Retired", oldHash);
            Set(Settings, "SHA256", hash);
            // Manual installs finish registration in Configure.
            if (next != null) Set(Settings, "Version", next.ToString());
        } catch {
            File.Replace(backup, Destination, null);
            Set(Settings, "SHA256", oldHash);
            if (next != null) Set(Settings, "Version", version);
            Forget(Settings, "Retired", oldHash);
            throw;
        }
        CleanupRetired();
    }
    internal bool CanRestart { get { return installedHash != null; } }
    internal void Restart() {
        if (!CanRestart || Digest(Destination) != installedHash)
            throw new IOException("新版程序已更改，请重新下载。");
        using (System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Destination) {
            UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(Destination)
        })) { }
    }
    // Opening an old copy in Downloads should not start an older editor
    // after a successful in-app update. Only trust our own managed path.
    internal bool PreferInstalled() {
        if (Same(source, Destination)) return false;
        try {
            Version current;
            if (Get(Settings, "Enabled") != "1" ||
                !Version.TryParse(Get(Settings, "Version"), out current) || current <= new Version(version) ||
                !File.Exists(Destination) ||
                ((File.GetAttributes(Path.GetDirectoryName(Destination)) | File.GetAttributes(Destination)) &
                    FileAttributes.ReparsePoint) != 0) return false;
            string hash = Get(Settings, "SHA256");
            if (hash == null || hash != Digest(Destination) || ProductVersion(Destination) != current) return false;
            installedHash = hash;
            return true;
        } catch (Exception) { return false; }
    }
    internal bool UpgradeWhileOpen() {
        Version installed;
        if (Get(Settings, "Enabled") != "1" || !File.Exists(Destination) ||
            !Version.TryParse(Get(Settings, "Version"), out installed) || installed >= new Version(version)) return false;
        return Configure(false) == "ready";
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
    // Only packaged icon names are accepted. Neither a project nor a web
    // message can supply icon bytes, a shell path or a shortcut target.
    internal static byte[] IconResource(string key) {
        if (key == null || !System.Text.RegularExpressions.Regex.IsMatch(key, @"\A[a-z]{1,16}\z")) return null;
        using (Stream input = typeof(DesktopIntegration).Assembly.GetManifestResourceStream("AThumbNail.Icon." + key + ".ico")) {
            if (input == null || input.Length < 22 || input.Length > 1024 * 1024) return null;
            using (var data = new MemoryStream()) { input.CopyTo(data); return data.ToArray(); }
        }
    }
    internal void UpdateIcon(string key) {
        if (State != "ready") return;
        string link = ExistingLink();
        if (link == null) return;
        string icon = Destination;
        if (key != "default") {
            byte[] data = IconResource(key);
            if (data == null) throw new InvalidDataException("Unknown app icon");
            string home = Path.GetDirectoryName(Destination), folder = Path.Combine(home, "Icons");
            if ((File.GetAttributes(home) & FileAttributes.ReparsePoint) != 0) throw new IOException();
            Directory.CreateDirectory(folder);
            if ((File.GetAttributes(folder) & FileAttributes.ReparsePoint) != 0) throw new IOException();
            string hash;
            using (var sha = SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(data)).Replace("-", "");
            icon = Path.Combine(folder, key + "-" + hash.Substring(0, 12) + ".ico");
            if (!File.Exists(icon)) {
                string temp = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
                try {
                    using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                        output.Write(data, 0, data.Length);
                    File.Move(temp, icon);
                } finally { if (File.Exists(temp)) File.Delete(temp); }
            }
            if ((File.GetAttributes(icon) & FileAttributes.ReparsePoint) != 0 || new FileInfo(icon).Length != data.Length ||
                Digest(icon) != hash) throw new InvalidDataException("Icon verification failed");
        }
        if (Shortcut.SetIcon(link, Destination, icon) && notify)
            NotifyPath(0x2000, 0x0005, link, IntPtr.Zero);
    }
    [DllImport("shell32.dll", EntryPoint = "SHChangeNotify", ExactSpelling = true, CharSet = CharSet.Unicode)]
    static extern void NotifyPath(int eventId, uint flags, string item1, IntPtr item2);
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
            CleanupRetired();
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
    internal static string ReadIcon(string file) {
        var link = (IShellLinkW)new ShellLink();
        try {
            ((IPersistFile)link).Load(file, 0);
            var path = new StringBuilder(32768); int index;
            link.GetIconLocation(path, path.Capacity, out index);
            return index == 0 ? path.ToString() : "";
        } finally { Marshal.ReleaseComObject(link); }
    }
    internal static bool SetIcon(string file, string target, string icon) {
        if (!BelongsTo(file, target) || String.Equals(icon, ReadIcon(file), StringComparison.OrdinalIgnoreCase)) return false;
        string temp = Path.Combine(Path.GetDirectoryName(file), "AThumbNail-" + Guid.NewGuid().ToString("N") + ".lnk");
        var link = (IShellLinkW)new ShellLink();
        try {
            ((IPersistFile)link).Load(file, 0);
            link.SetIconLocation(icon, 0);
            ((IPersistFile)link).Save(temp, true);
            if (!BelongsTo(temp, target) || !String.Equals(icon, ReadIcon(temp), StringComparison.OrdinalIgnoreCase) ||
                !BelongsTo(file, target)) throw new IOException("快捷方式校验失败");
            File.Replace(temp, file, null);
            return true;
        } finally {
            Marshal.ReleaseComObject(link);
            if (File.Exists(temp)) File.Delete(temp);
        }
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
