using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyVersion("1.2.3.0")]
[assembly: System.Reflection.AssemblyProduct("AThumbNail")]
[assembly: System.Reflection.AssemblyCompany("AThumbNail")]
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
        foreach (string id in "glacier apricot christmas jade cobalt ink porcelain doom graduation allcaps grass ender".Split(' ')) {
            desktop.UpdateIcon(id);
            string file = Shortcut.ReadIcon(link);
            Check(File.Exists(file) && Path.GetFileName(file).StartsWith(id + "-") && Shortcut.BelongsTo(link, dest), "icon " + id);
            Check(Convert.ToBase64String(File.ReadAllBytes(file)) == Convert.ToBase64String(DesktopIntegration.IconResource(id)), "icon bytes " + id);
            using (var img = new System.Drawing.Icon(file)) Check(img.Width >= 16, "icon decoding");
            var writeTime = File.GetLastWriteTimeUtc(link);
            desktop.UpdateIcon(id);
            Check(writeTime == File.GetLastWriteTimeUtc(link), "rewrote unmodified shortcut");
        }
        foreach (var bad in new string[]{"", "unknown", "Default", "glacier\n", "../glacier", "a.ico", @"C:\windows", null})
            Check(DesktopIntegration.IconResource(bad) == null, "accepted arbitrary icon");
        desktop.UpdateIcon("default");
        Check(Shortcut.ReadIcon(link) == dest && File.ReadAllText(dest) == "unit test fixture", "restore default icon");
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
        installed.UpdateIcon("jade"); Check(!File.Exists(link), "icon created a deleted shortcut");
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
        desktop.UpdateIcon("glacier"); Check(File.ReadAllText(link) == "unrelated file", "modified unrelated shortcut");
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
    static string Hash(byte[] bytes) {
        using (var sha = System.Security.Cryptography.SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
    }
    static void WhileRunning(string dest, Action update) {
        var start = new System.Diagnostics.ProcessStartInfo(dest,"--test-active") {
            UseShellExecute=false, CreateNoWindow=true, RedirectStandardInput=true, RedirectStandardOutput=true
        };
        using (var running = System.Diagnostics.Process.Start(start)) {
            try {
                Check(running.StandardOutput.ReadLine()=="ready","active instance failed");
                update();
                Check(!running.HasExited,"update ended an active editing session");
            } finally {
                running.StandardInput.Close();
                Check(running.WaitForExit(5000),"fixture did not exit");
            }
        }
    }
    static void ManagedUpdate(string temp, RegistryKey user, RegistryKey merged) {
        const string settings = @"Software\AThumbNail\Desktop";
        string apps = Path.Combine(temp, "Installed"), desk = Directory.CreateDirectory(Path.Combine(temp, "Desk")).FullName;
        string shortcut = Path.Combine(desk, "AThumbNail.lnk");
        string source = typeof(WindowsChecks).Assembly.Location;
        var app = new DesktopIntegration(source, apps, desk, null, user, merged, false);
        Check(app.Configure(false) == "ready", "fixture install");
        string dest = app.Destination;
        var previous = File.ReadAllBytes(Path.Combine(temp, "Previous.exe"));
        File.WriteAllBytes(dest,previous);
        using (var k = user.CreateSubKey(settings)) {
            k.SetValue("SHA256",Hash(previous).ToUpperInvariant());
            k.SetValue("Version","1.2.2.0");
        }
        WhileRunning(dest, () => {
            Check(app.UpgradeWhileOpen(),"manual download while previous editor open");
            Check(Hash(File.ReadAllBytes(dest)) == Hash(File.ReadAllBytes(source)) &&
                Shortcut.BelongsTo(shortcut,dest) && Directory.GetFiles(desk).Length == 1,"manual upgrade left old target");
        });
        Console.WriteLine("PASS launching updated download while a previous desktop version is running");
        var installed = new DesktopIntegration(dest, apps, desk, null, user, merged, false);
        Check(installed.Configure(false) == "ready" && installed.CanInstall, "from shortcut");
        Check(Directory.GetFiles(apps).Length == 1 && Value(user,settings,"Retired") == null,
            "previous mapped desktop build not cleaned up");
        var old = File.ReadAllBytes(dest);
        var next = File.ReadAllBytes(Path.Combine(temp, "Next.exe"));
        string prefix = new string('a', 32) + "/install/website/";
        string route = prefix + "1.2.3/" + next.Length + "/" + Hash(next);
        var build = ReleaseFile.ParseInstall(route);
        Check(build != null && build.IsInstall && build.Website &&
            build.Url.AbsoluteUri == "https://amosgame.com/athumbnail/downloads/AThumbNail-1.2.3-win-x64.exe?v=" + Hash(next),
            "fixed install URL");
        var gh = ReleaseFile.ParseInstall(route.Replace("website","github"));
        Check(gh.Url.AbsoluteUri == "https://github.com/Goatamos-oss/AThumbNail/releases/download/v1.2.3/AThumbNail-1.2.3-win-x64.exe","fixed backup URL");
        try { build.Redirect(0,"https://objects.githubusercontent.com/example");throw new Exception("redirect accepted"); }
        catch (InvalidDataException) { }
        foreach (var s in new [] { route+"?x",route+"/extra",route.Replace("website","elsewhere"),route.Replace("1.2.3","01.2.3"),
                route.Substring(0,route.Length-1), prefix+"1.2.3/0/"+Hash(next),prefix+"1.2.3/251658241/"+Hash(next) })
            Check(ReleaseFile.ParseInstall(s) == null, "invalid install path");
        Check(ReleaseFile.Parse(route) == null, "install through GET");
        Action<ReleaseFile,byte[],bool> rejected = (file,data,cancel) => {
            bool failed = false;
            try {
                using (var ms = new MemoryStream(data)) installed.Install(file,ms,new CancellationToken(cancel));
            } catch (IOException) { failed = true; }
              catch (InvalidDataException) { failed = true; }
              catch (OperationCanceledException) { failed = true; }
            Check(failed && !installed.CanRestart && Hash(File.ReadAllBytes(dest)) == Hash(old) &&
                Value(user,settings,"Version") == "1.2.3.0" && Directory.GetFiles(apps).Length == 1,
                "failed update did not preserve the original: " + failed + "/" + installed.CanRestart +
                "/" + (Hash(File.ReadAllBytes(dest)) == Hash(old)) + "/" + Value(user,settings,"Version") +
                "/" + String.Join(" ",Array.ConvertAll(Directory.GetFiles(apps),Path.GetFileName)));
        };
        rejected(build,next,true);
        rejected(build,new byte[12],false);
        rejected(build,new byte[next.Length],false);
        rejected(ReleaseFile.ParseInstall(route.Replace("1.2.3","1.2.4")),next,false);
        rejected(ReleaseFile.ParseInstall(prefix+"1.2.3/"+old.Length+"/"+Hash(old)),old,false);
        using (var locked = File.Open(dest,FileMode.Open,FileAccess.Read,FileShare.Read)) rejected(build,next,false);
        using (var k = user.CreateSubKey(settings)) k.SetValue("SHA256","different");
        rejected(build,next,false);
        using (var k = user.CreateSubKey(settings)) k.SetValue("SHA256",Hash(old).ToUpperInvariant());
        WhileRunning(dest, () => {
            using (var ms = new MemoryStream(next)) installed.Install(build,ms,CancellationToken.None);
            Check(installed.CanRestart && !installed.CanInstall,"in-use update");
        });
        Check(Value(user,settings,"Version")=="1.2.3.1" && Hash(File.ReadAllBytes(dest))==Hash(next),"same-version upgrade");
        Check(Shortcut.BelongsTo(shortcut,dest) && Directory.GetFiles(desk).Length==1,"stale or duplicate shortcut");
        Check(app.Configure(true)=="newer" && Hash(File.ReadAllBytes(dest))==Hash(next),"old download overwrote update");
        Check(!app.UpgradeWhileOpen(),"did not prevent downgrade while running");
        Check(!installed.PreferInstalled(),"shortcut redirect loop");
        Check(app.PreferInstalled() && app.CanRestart,"stale download did not select installed build");
        using (var k = user.CreateSubKey(settings)) k.SetValue("Enabled","0");
        Check(!app.PreferInstalled(),"redirect after desktop opt-out");
        using (var k = user.CreateSubKey(settings)) k.SetValue("Enabled","1");
        File.WriteAllBytes(dest,old);
        Check(!app.PreferInstalled(),"redirect to modified target");
        Console.WriteLine("PASS managed update while running, same-version revision, shortcut, locked and tampered files, cancellation and downgrade");
    }
    static void DocumentWrites(string temp) {
        string root=Path.Combine(temp,"Binding"),file=Path.Combine(root,"封面 1 #%.athumb");
        Directory.CreateDirectory(root);
        var files=new ProjectDocuments(root);
        string a="{\"format\":\"athumbnail\",\"version\":1,\"project\":{\"name\":\"雪\"}}";
        string b=a.Replace("雪","Battle 2");
        Func<string,Stream> body=v=>new MemoryStream(System.Text.Encoding.UTF8.GetBytes(v));
        string linked=files.Save(file,"new",body(a)).GetAwaiter().GetResult();
        string id=linked.Split(':')[0],revision=linked.Split(':')[1];
        Check(!linked.Contains(root)&&files.GrantedPath(id)==file&&File.ReadAllText(file)==a,"file grant");
        Check(Uri.UnescapeDataString(linked.Split(':')[2])==Path.GetFileName(file),"filename encoding");
        var restart=new ProjectDocuments(root);
        string next=restart.Save(restart.GrantedPath(id),revision,body(b)).GetAwaiter().GetResult();
        Check(next.Split(':')[0]==id&&File.ReadAllText(file)==b,"same file after restart");
        foreach(string bad in new string[]{file,Path.GetFileName(file),"..",new string('e',32),id+"/x"}) {
            bool rejected=false;
            try { restart.GrantedPath(bad); } catch(IOException) { rejected=true; }
            Check(rejected,"unknown file handle");
        }
        bool invalid=false;
        try { restart.Save(file,next.Split(':')[1],body("partial")).GetAwaiter().GetResult(); }
        catch(InvalidDataException) { invalid=true; }
        Check(invalid&&File.ReadAllText(file)==b,"failed save changed original");
        File.WriteAllText(file,"external edit");
        bool conflict=false;
        try { restart.Save(file,next.Split(':')[1],body(a)).GetAwaiter().GetResult(); }
        catch(DocumentConflict) { conflict=true; }
        Check(conflict&&File.ReadAllText(file)=="external edit","overwrote external change");
        bool busy=false;
        using(var source=File.Open(file,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            try { restart.Save(file,ProjectDocuments.Stamp(file),body(a)).GetAwaiter().GetResult(); }
            catch(IOException) { busy=true; }
        }
        Check(busy&&File.ReadAllText(file)=="external edit","overwrote locked file");
        using(var source=ProjectDocuments.Read(file)) {
            restart.Save(file,ProjectDocuments.Stamp(file),body(a)).GetAwaiter().GetResult();
            Check(source.ReadByte()=='e'&&File.ReadAllText(file)==a,"pending WebView read prevented atomic save");
        }
        Check(Directory.GetFiles(root,"*.tmp").Length==0&&Directory.GetFiles(root,"*.athumb").Length==1,"extra files");
        Console.WriteLine("PASS file grant, atomic replacement, restart, conflicts, handles and write failure");
    }
    static void Open(string temp) {
        DocumentWrites(temp);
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
            Check(box.OpenedPath(id)==file,"Explorer origin of a file grant");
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
        if (args.Length == 1 && args[0] == "--test-active") {
            Console.WriteLine("ready"); Console.ReadLine(); return 0;
        }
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
    // Exercise the missing-runtime dialog in memory only. Never install a
    // system component or modify the actual WebView2 profile during tests.
    static void Click(RuntimeHelp form, string name) {
        var button = (Button)form.Controls.Find(name,true)[0];
        typeof(Button).GetMethod("OnClick",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance)
            .Invoke(button,new object[]{EventArgs.Empty});
    }
    static void RuntimeDialog() {
        string link = "";
        int calls = 0;
        using (var dialog = new RuntimeHelp(() => ++calls, url => link=url)) {
            Check(calls==0 && link=="", "implicit install");
            Click(dialog,"web");
            Check(link=="https://amosgame.com/athumbnail/editor/" && calls==0, "web fallback");
        }
        using (var dialog = new RuntimeHelp(() => ++calls, url => link=url)) {
            Click(dialog,"retry");
            Check(dialog.DialogResult==DialogResult.Retry && calls==0, "manual retry");
        }
        using (var dialog = new RuntimeHelp(() => ++calls==1 ? 1223 : 0, url => link=url)) {
            for (int i=0;i<2;i++) {
                Click(dialog,"install");
                var limit=DateTime.UtcNow.AddSeconds(4);
                while(!dialog.Controls.Find("install",true)[0].Enabled && DateTime.UtcNow<limit) {
                    Application.DoEvents(); Thread.Sleep(5);
                }
                Check(calls==i+1 && dialog.DialogResult==(i==0 ? DialogResult.None : DialogResult.Retry), "missing-runtime retry");
                if(i==0)Check(dialog.Controls.Find("status",true)[0].Text.Contains("000004C7"),"cancelled setup status");
            }
        }
        Console.WriteLine("PASS WebView2 prompt, browser-only option, manual retry, cancelled and successful setup simulations");
    }
    static void Run(string temp, string key) {
        Releases();
        using (var user = Registry.CurrentUser.CreateSubKey(key))
        using (var merged = user.CreateSubKey("TestMergedClasses"))
            Desktop(temp, user, merged);
        using (var user = Registry.CurrentUser.CreateSubKey(key + @"\Managed"))
        using (var merged = user.CreateSubKey("TestMergedClasses"))
            ManagedUpdate(temp, user, merged);
        // No UI pump is needed in this test process.
        var context = SynchronizationContext.Current;
        try { SynchronizationContext.SetSynchronizationContext(null); Open(temp); }
        finally { SynchronizationContext.SetSynchronizationContext(context); }
        RuntimeDialog();
    }
}
