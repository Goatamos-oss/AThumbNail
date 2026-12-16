using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

public static class WindowsChecks {
    static void Check(bool ok, string text) {
        if (!ok) throw new Exception(text);
    }
    static string Value(RegistryKey key, string sub, string name) {
        using (var k = key.OpenSubKey(sub)) return k == null ? null : k.GetValue(name) as string;
    }
    static void Desktop(string temp, RegistryKey user, RegistryKey merged) {
        string source = Path.Combine(temp, "AThumbNail-download.exe");
        string apps = Path.Combine(temp, "User Programs");
        string desk = Directory.CreateDirectory(Path.Combine(temp, "Desktop")).FullName;
        string link = Path.Combine(desk, "AThumbNail.lnk");
        File.WriteAllText(source, "unit test fixture");
        var desktop = new DesktopIntegration(source, apps, desk, null, user, merged, false);
        string dest = desktop.Destination;
        const string root = @"Software\Classes\";
        const string ext = root + ".athumb";
        const string command = root + @"AThumbNail.Project\shell\open\command";
        const string settings = @"Software\AThumbNail\Desktop";
        Check(desktop.Configure(false) == "ready", "first install");
        Check(File.Exists(link) && Shortcut.BelongsTo(link, dest), "wrong target");
        Check(Value(user, command, "") == "\"" + dest + "\" \"%1\"", "not a quoted path");
        Check(Value(user, ext, "") == "AThumbNail.Project", "project extension");
        Check(Value(user, @"Software\RegisteredApplications","AThumbNail") == @"Software\AThumbNail\Capabilities", "default apps registration");
        using (var ids = user.OpenSubKey(ext + @"\OpenWithProgids"))
            Check(ids.GetValueKind("AThumbNail.Project") == RegistryValueKind.None, "missing Open With");
        foreach (string type in new string[] {".png",".json",".zip",".cccover",".exe",".lnk"})
            Check(user.OpenSubKey(root + type) == null, "unrelated extension " + type);
        File.Delete(source);
        Check(File.Exists(dest) && File.ReadAllText(dest) == "unit test fixture", "deleting download broke link");
        var installed = new DesktopIntegration(dest, apps, desk, null, user, merged, false);
        Check(installed.Configure(false) == "ready", "launch from shortcut");
        File.Delete(link);
        Check(installed.Configure(false) == "ready" && !File.Exists(link), "recreated deleted shortcut");
        Check(installed.Configure(true) == "ready" && File.Exists(link), "repair");
        File.WriteAllText(source, "next version");
        using (var k = user.CreateSubKey(settings)) k.SetValue("Version", "0.0.0.0");
        Check(desktop.Configure(true) == "ready" && File.ReadAllText(dest) == "next version", "update");
        Check(Directory.GetFiles(desk).Length == 1, "duplicate link");
        using (var k = user.CreateSubKey(settings)) k.SetValue("Version", "99.0.0.0");
        Check(desktop.Configure(false) == "newer", "downgrade");
        using (var k = user.CreateSubKey(settings)) k.SetValue("Version", "0.0.0.0");
        using (var k = user.CreateSubKey(ext)) k.SetValue("", "Another.Project");
        Check(desktop.Remove() == "off" && !File.Exists(link), "unlink");
        Check(Value(user, command, "") == null && Value(user, ext, "") == "Another.Project", "other default overwritten");
        Check(desktop.Configure(false) == "off" && !File.Exists(link), "re-enabled on restart");
        File.WriteAllText(link, "unrelated file");
        Check(desktop.Configure(true) == "ready" && Directory.GetFiles(desk).Length == 2, "conflicting name");
        Check(File.ReadAllText(link) == "unrelated file" && Value(user, ext, "") == "Another.Project", "overwrite");
        Check(desktop.Remove() == "off" && Directory.GetFiles(desk).Length == 1 && File.Exists(link), "wrong shortcut removed");
        using (var k = user.CreateSubKey(ext)) k.DeleteValue("");
        using (var k = merged.CreateSubKey(".athumb")) k.SetValue("", "Existing.Machine.App");
        Check(desktop.Configure(true) == "ready" && Value(user, ext, "") == null, "machine override");
        File.WriteAllText(dest, "different executable");
        Check(desktop.Configure(true) == "partial" && File.ReadAllText(dest) == "different executable", "unmanaged EXE replaced");
        Console.WriteLine("Per-user registration, .lnk, upgrade, repair, opt-out and conflict handling passed");
    }
    static void Open(string temp) {
        string file = Path.Combine(temp, "Project 01 # % 2.ATHUMB");
        File.WriteAllText(file, "sample");
        foreach (var value in new string[] { "missing.txt", "project.athumb.json", "project.zip", @"\\host\file.athumb", @"C:\file.txt:stream.athumb" }) {
            bool invalid = false;
            try { ProjectInbox.Resolve(value); } catch (Exception) { invalid = true; }
            Check(invalid, "invalid path accepted");
        }
        using (var box = new ProjectInbox()) {
            string id = box.Add(file);
            Check(id.Length == 32 && box.Open(file) == null, "path must not be a ticket");
            var stream = box.Open(id);
            Check(stream.Length == 6 && box.Open(id) == null, "single-use ticket");
            box.Finish(id);
            Check(!stream.CanRead && box.Open(id) == null, "finished stream");
            using (var f = File.OpenWrite(file)) f.SetLength(ProjectInbox.Limit+1);
            string large = box.Add(file);
            bool rejected = false;
            try { box.Open(large); } catch (InvalidDataException) { rejected = true; }
            Check(rejected, "project size limit");
        }
        // A separate random pipe never targets the user's editor.
        // Closing just as the next listener is created used to leave an orphaned accept.
        for (int i = 0; i < 36; i++) {
            string endpoint = "ATH-Checks-" + Guid.NewGuid().ToString("N");
            using (var pipe = new ProjectPipe(endpoint)) {
                string actual = null;
                int calls = 0;
                Task task = pipe.Listen(delegate(string path) { actual = path; calls++; return true; });
                if (i % 3 != 0) {
                    Check(ProjectPipe.Forward(file, endpoint) && actual == file, "forward file to existing editor");
                    if (i % 3 == 2) {
                        Check(ProjectPipe.Forward(null, endpoint) && actual == null && calls == 2, "activate existing editor");
                    }
                }
                pipe.Dispose();
                Check(task.Wait(4000), "pipe did not shut down, cycle " + i);
            }
        }
        Console.WriteLine("Project path validation, file size, single-use stream and same-user IPC passed");
    }
    [STAThread]
    public static int Main(string[] args) {
        try {
            string temp = Path.GetFullPath(args[0]);
            var folder = new DirectoryInfo(temp);
            Check(String.Equals(folder.Parent.FullName,Path.GetTempPath().TrimEnd('\\'),StringComparison.OrdinalIgnoreCase)
                && System.Text.RegularExpressions.Regex.IsMatch(folder.Name,"^ATH-Integration-[a-f0-9]{32}$")
                && args[1] == @"Software\" + folder.Name, "Unexpected test location");
            Run(temp, args[1]);
            return 0;
        } catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }
    static void Releases() {
        ReleaseFile.ConfigureTransport();
        bool legacy;
        Check(AppContext.TryGetSwitch("Switch.System.Net.DontEnableSchUseStrongCrypto",out legacy) && !legacy &&
              AppContext.TryGetSwitch("Switch.System.Net.DontEnableSystemDefaultTlsVersions",out legacy) && !legacy,
              "use system transport settings");
        string ticket = new string('a',32);
        var record = ReleaseFile.Parse(ticket + "/latest");
        string repo = "https://github.com/Goatamos-oss/AThumbNail/releases/";
        Check(record != null && record.IsRecord && record.Url.AbsoluteUri == repo + "latest/download/release.json", "release record");
        Check(ReleaseFile.Parse(ticket + "/latest/") == null && ReleaseFile.Parse(ticket + "/latest?x") == null, "record parameters");
        foreach (var path in new [] {
            "https://example.org/Goatamos-oss/AThumbNail/releases/download/v0.6.7/release.json",
            repo + "download/v00.6.7/release.json",repo + "download/v0.6.7/release.txt",
            repo + "download/v0.6.7/release.json?x",repo + "download/v0.6.7/release.json#y",
            repo + "download/latest/release.json",repo + "download/v0.6.7/../release.json"
        }) {
            try { record.Redirect(0,path); throw new Exception("bad tag redirect"); }
            catch (InvalidDataException) { }
        }
        string target = repo + "download/v0.6.7/release.json";
        Check(record.Redirect(0,target).AbsoluteUri == target && record.RecordVersion == "0.6.7","tag redirect");
        try { record.Redirect(1,target); throw new Exception("repeated tag redirect"); }
        catch (InvalidDataException) { }
        foreach (var n in new [] { 0, ReleaseFile.RecordLimit + 1 }) {
            using (var input = new MemoryStream(new byte[n])) {
                try { record.Read(input,CancellationToken.None,null); throw new Exception("record length"); }
                catch (InvalidDataException) { }
            }
        }
        using (var input = new MemoryStream(new byte[217]))
        using (var data = record.Read(input,CancellationToken.None,null))
            Check(data.Length == 217 && data.Position == 0,"bounded update record");
        Console.WriteLine("PASS fixed release metadata route, exact tag, bounded record and transport configuration");
        var file = ReleaseFile.Parse(ticket + "/0.6.2/3");
        try { file.Redirect(0,target); throw new Exception("tag redirect for EXE"); }
        catch (InvalidDataException) { }
        Check(file != null && file.Ticket == ticket && file.Size == 3, "update file");
        Check(file.Url.AbsoluteUri == "https://github.com/Goatamos-oss/AThumbNail/releases/download/v0.6.2/AThumbNail-0.6.2-win-x64.exe", "fixed route");
        foreach (var text in new [] { "0.5.4/0", "0.5.4/251658241", "00.2.0/4", "0.2.1/03", "0.2.0/2/x", "0.5.4/1?file=other", "0.3/9" })
            Check(ReleaseFile.Parse(ticket + "/" + text) == null, "update request " + text);
        foreach (var text in new [] { "file:///test", "https://example.org/file", "http://release-assets.githubusercontent.com/x", "https://objects.githubusercontent.com:3333/test" }) {
            try { ReleaseFile.Asset(text); throw new Exception("unrecognised update link"); }
            catch (InvalidDataException) { }
        }
        Check(ReleaseFile.Asset("https://release-assets.githubusercontent.com/github-production-release-asset/a?test=1") != null,"valid redirect");
        using (var src = new MemoryStream(new byte[] {1,2,3}))
        using (var result = file.Read(src,CancellationToken.None,null))
            Check(result.Position == 0 && result.Length == 3 && result.ReadByte() == 1,"release data");
        foreach (var count in new [] { 2, 4 }) {
            using (var src = new MemoryStream(new byte[count])) {
                try { file.Read(src,CancellationToken.None,null); throw new Exception("wrong size"); }
                catch (InvalidDataException) { }
            }
        }
        using (var src = new MemoryStream(new byte[] {1,2,3})) {
            try { file.Read(src,new CancellationToken(true),null); throw new Exception("cancelled update"); }
            catch (OperationCanceledException) { }
        }
        Console.WriteLine("PASS fixed release path, asset hosts, cancellation and exact-length in-memory response");
    }
    static void Run(string temp, string key) {
        Releases();
        using (var user = Registry.CurrentUser.CreateSubKey(key))
        using (var merged = user.CreateSubKey("TestMergedClasses"))
            Desktop(temp, user, merged);
        // No UI pump is needed in this test process.
        var context = SynchronizationContext.Current;
        try { SynchronizationContext.SetSynchronizationContext(null); Open(temp); }
        finally { SynchronizationContext.SetSynchronizationContext(context); }
    }
}
