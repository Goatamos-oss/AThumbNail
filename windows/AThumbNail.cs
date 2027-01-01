// Single-file Windows host. The per-user desktop link uses a stable copy.
// The local web origin serves the editor directly from the running EXE.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("AThumbNail · 视频封面（测试版）")]
[assembly: AssemblyProduct("AThumbNail")]
[assembly: AssemblyCompany("AThumbNail")]
[assembly: AssemblyDescription("本地封面编辑器 · 免费测试版")]
[assembly: AssemblyVersion("0.6.26.0")]
[assembly: AssemblyFileVersion("0.6.26.0")]

internal static class Program {
    // A coarse, local RAM budget. Never send an inventory of the machine
    // to the web page or persist hardware information in project files.
    [StructLayout(LayoutKind.Sequential)]
    struct MemoryStatus {
        internal uint Length, Load;
        internal ulong Total, Available, TotalPage, AvailablePage, TotalVirtual, AvailableVirtual, Extended;
    }
    [DllImport("kernel32.dll")]
    static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
    internal static int RenderTier() {
        var status = new MemoryStatus();
        status.Length = (uint)Marshal.SizeOf(typeof(MemoryStatus));
        if (!GlobalMemoryStatusEx(ref status)) return 0;
        ulong free = status.Available >> 20, total = status.Total >> 20;
        if (free >= 6144 && total >= 22528) return 3;
        if (free >= 3072 && total >= 12288) return 2;
        return free >= 1536 && total >= 6144 ? 1 : 0;
    }
    internal static DesktopIntegration Relaunch;
#if PREVIEW_BUILD
    internal const string Title = "AThumbNail · 视频封面（功能预览版）";
    internal const string Channel = "AThumbNail-Preview";
#else
    internal const string Title = "AThumbNail · 视频封面（测试版）";
    internal const string Channel = "AThumbNail";
#endif
    internal static readonly string Home = Path.Combine(Environment.GetFolderPath(
        Environment.SpecialFolder.LocalApplicationData), Channel);
    internal static Stream Resource(string name) {
        return typeof(Program).Assembly.GetManifestResourceStream(name);
    }
    private static byte[] Bytes(string name) {
        using (Stream src = Resource(name))
        using (var dest = new MemoryStream()) {
            src.CopyTo(dest);
            return dest.ToArray();
        }
    }
    private static Assembly Resolve(object sender, ResolveEventArgs args) {
        var name = new AssemblyName(args.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        return Assembly.Load(Bytes(name + ".dll"));
    }
    private static string Hash(byte[] bytes) {
        using (var hash = SHA256.Create()) return BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-", "");
    }
    private static string Loader() {
        byte[] loader = Bytes("WebView2Loader.dll");
        var hash = Hash(loader);
        string dir = Path.Combine(Home, "Runtime", hash.Substring(0, 16));
        Directory.CreateDirectory(dir);
        string file = Path.Combine(dir, "WebView2Loader.dll");
        if (!File.Exists(file) || Hash(File.ReadAllBytes(file)) != hash) File.WriteAllBytes(file, loader);
        if (Hash(File.ReadAllBytes(file)) != hash) throw new InvalidDataException("WebView2 组件校验失败");
        string license = Path.Combine(dir, "WebView2-LICENSE.txt");
        if (!File.Exists(license)) File.WriteAllBytes(license, Bytes("WebView2-LICENSE.txt"));
        return dir;
    }
    [STAThread]
    private static void Main(string[] args) {
        ReleaseFile.ConfigureTransport();
        AppDomain.CurrentDomain.AssemblyResolve += Resolve;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool portable = args.Length > 0 && args[0] == "--portable";
        int start = portable ? 1 : 0;
#if PREVIEW_BUILD
        // Keep experimental project files, shortcuts and drafts out of the release install.
        portable = true;
#endif
        string project = null;
        try {
            if (args.Length > start + 1) throw new InvalidDataException("请一次打开一个 .athumb 工程。");
            if (args.Length > start) project = ProjectInbox.Resolve(args[start]);
        } catch (Exception error) { MessageBox.Show(error.Message, Title); return; }
        bool first;
        using (var single = new Mutex(true, @"Local\" + Channel + ".Standalone", out first)) {
            if (!first) {
                // A freshly downloaded build can be opened while the previous
                // one is still running. Never close that user's editing session.
                if (!portable && project == null) {
                    try {
                        if (DesktopIntegration.ForUser().UpgradeWhileOpen())
                            MessageBox.Show("已更新桌面版。保存工程，退出旧版后从快捷方式打开新版。\nDesktop update installed. Save your project, close the old version and reopen it from the shortcut.", Title);
                    } catch (Exception) { /* Still try to activate the running window. */ }
                }
                if (!ProjectPipe.Forward(project))
                    MessageBox.Show("另一个版本正在运行或没有响应。请保存工程，退出原窗口后再打开。\nAnother version is running or unresponsive. Save your project and close that window before trying again.", Title);
                return;
            }
            try {
                var installed = !portable && project == null ? DesktopIntegration.ForUser() : null;
                if (installed != null && installed.PreferInstalled()) Relaunch = installed;
                else Run(Loader(), project, portable);
            }
            catch (Exception error) { MessageBox.Show("启动失败，请检查本机文件和可用空间。\nCould not start. Check the app files and free disk space.\n" + error.Message, Title); }
        }
        // Release the project pipe and single-instance mutex before restart.
        if (Relaunch != null) {
            try { Relaunch.Restart(); }
            catch (Exception) { MessageBox.Show("无法重启。请从桌面快捷方式打开新版。\nCould not restart. Use the desktop shortcut to open the new version.", Title); }
        }
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void Run(string folder, string project, bool portable) {
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
        using (var files = new ZipArchive(Resource("editor.zip"), ZipArchiveMode.Read)) {
            Library.Files = files;
            using (var root = new Window(project, portable)) Application.Run(root);
        }
    }
}

internal static class Library {
    internal const string Origin = "https://editor.athumbnail.invalid";
    internal const string Home = Origin + "/editor/index.html";
    internal static ZipArchive Files;
    internal static bool IsEditor(string url) {
        return url == Home || (url != null && url.StartsWith(Home + "#", StringComparison.Ordinal));
    }
    static readonly Dictionary<string, string> ContentTypes = new Dictionary<string, string> {
        { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" },
        { ".html", "text/html; charset=utf-8" }, { ".svg", "image/svg+xml" },
        { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".webp", "image/webp" },
        { ".json", "application/json; charset=utf-8" }, { ".csv", "text/csv; charset=utf-8" },
        { ".txt", "text/plain; charset=utf-8" }, { ".md", "text/plain; charset=utf-8" },
        { ".zip", "application/zip" }, { ".nbt", "application/octet-stream" }, { ".litematic", "application/octet-stream" }
    };
    // User-initiated. No path, query or URL from the WebView selects a file.
    // Inspect only the Java client download cache. The response contains a
    // matching resource pack, never an account ID, directory name or log.
    static byte[] FindHoplite() {
        string game = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), ".minecraft");
        string root = Path.Combine(game, "downloads");
        const FileAttributes link = FileAttributes.ReparsePoint;
        // Launchers often relocate .minecraft to another disk via a junction.
        // Accept that game root, but never follow links below it.
        if (!Directory.Exists(root) || (File.GetAttributes(root) & link) != 0) return null;
        var files = new List<FileInfo>();
        foreach (DirectoryInfo folder in new DirectoryInfo(root).EnumerateDirectories()) {
            Guid uuid;
            if (!Guid.TryParseExact(folder.Name, "D", out uuid) || (folder.Attributes & link) != 0) continue;
            try {
                foreach (FileInfo file in folder.EnumerateFiles()) {
                    if (Regex.IsMatch(file.Name, "^[0-9a-fA-F]{40}$") && (file.Attributes & link) == 0 &&
                            file.Length > 0 && file.Length <= 48 * 1024 * 1024) files.Add(file);
                    if (files.Count >= 1200) break;
                }
            } catch (IOException) { } catch (UnauthorizedAccessException) { }
            if (files.Count >= 1200) break;
        }
        files.Sort((a,b) => b.LastWriteTimeUtc.CompareTo(a.LastWriteTimeUtc));
        int visited = 0;
        foreach (FileInfo file in files) {
            if (++visited > 220) break;
            try {
                using (var input = new FileStream(file.FullName, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                    if (input.Length != file.Length || (File.GetAttributes(file.FullName) & link) != 0) continue;
                    using (var zip = new ZipArchive(input, ZipArchiveMode.Read, true)) {
                        const string items = "assets/civilization/models/item/";
                        if (zip.GetEntry("pack.mcmeta") == null ||
                            zip.GetEntry(items + "glider/hoplite/normal.json") == null ||
                            (zip.GetEntry(items + "tools/midas_sword/normal.json") == null &&
                             zip.GetEntry(items + "tools/poseidon_trident/normal/default.json") == null)) continue;
                    }
                    input.Position = 0;
                    using (var reader = new BinaryReader(input)) {
                        byte[] data = reader.ReadBytes((int)input.Length);
                        if (data.Length == input.Length) return data;
                    }
                }
            } catch (InvalidDataException) { } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
        return null;
    }
    // Fixed public catalogue, announcements and aggregate counter only. No redirects, cookies or user-selected hosts.
    static async void SendCreatorShelf(CoreWebView2Environment env, CoreWebView2WebResourceRequestedEventArgs args, string feed, string page) {
        using (var deferral = args.GetDeferral()) {
            try {
                byte[] payload = await Task.Run(() => {
                    var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create(
                        feed == "highlights" ? "https://amosgame.com/athumbnail/art/highlights.json" :
                        feed == null ? "https://amosgame.com/athumbnail/api/users" :
                        "https://amosgame.com/athumbnail/api/community/posts?size=16&feed=" + feed + "&page=" + page);
                    req.AllowAutoRedirect = false;
                    req.Timeout = 8000;
                    req.ReadWriteTimeout = 8000;
                    using (var res = (System.Net.HttpWebResponse)req.GetResponse()) {
                        if ((int)res.StatusCode != 200 || res.ContentLength > 524288 ||
                            !res.ContentType.StartsWith("application/json", StringComparison.OrdinalIgnoreCase))
                            throw new InvalidDataException();
                        using (var stream = res.GetResponseStream())
                        using (var output = new MemoryStream()) {
                            var buf = new byte[8192];
                            int n;
                            while ((n = stream.Read(buf, 0, buf.Length)) > 0) {
                                if (output.Length + n > 524288) throw new InvalidDataException();
                                output.Write(buf, 0, n);
                            }
                            return output.ToArray();
                        }
                    }
                });
                args.Response = env.CreateWebResourceResponse(new MemoryStream(payload, false), 200, "OK",
                    "Content-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
            } catch (Exception) {
                try { args.Response = env.CreateWebResourceResponse(null, 502, "Unavailable", "Cache-Control: no-store"); }
                catch (Exception) { }
            }
        }
    }
    static async void SendHoplite(CoreWebView2Environment env, CoreWebView2WebResourceRequestedEventArgs args) {
        using (var deferral = args.GetDeferral()) {
            try {
                byte[] result = await Task.Run(() => FindHoplite());
                if (result == null) {
                    args.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
                } else {
                    args.Response = env.CreateWebResourceResponse(new MemoryStream(result, false), 200, "OK",
                        "Content-Type: application/zip\r\nContent-Length: " + result.Length +
                        "\r\nCache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin\r\nX-Content-Type-Options: nosniff");
                }
            } catch (Exception) {
                try { args.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store"); }
                catch (Exception) { /* Window closed while the file was being read. */ }
            }
        }
    }
    internal static void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs args) {
        var env = ((CoreWebView2)sender).Environment;
        var uri = new Uri(args.Request.Uri);
        string filename = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/'));
        var shelf = System.Text.RegularExpressions.Regex.Match(filename, @"\Alocal/community/shelf/(featured|popular|latest|projects)/([1-9]\d{0,3})\z");
        if ((shelf.Success || filename == "local/community/metrics" || filename == "local/community/highlights") && args.Request.Uri == Origin + "/" + filename && args.Request.Method == "GET" &&
            args.Request.Headers.Contains("X-AThumbNail-Local") && args.Request.Headers.GetHeader("X-AThumbNail-Local") == "creator-shelf" &&
            IsEditor(((CoreWebView2)sender).Source)) {
            SendCreatorShelf(env, args, shelf.Success ? shelf.Groups[1].Value : filename == "local/community/highlights" ? "highlights" : null, shelf.Success ? shelf.Groups[2].Value : null);
            return;
        }
        if (args.Request.Uri == Origin + "/local/hoplite-pack" && args.Request.Method == "GET" &&
            args.Request.Headers.Contains("X-AThumbNail-Local") && args.Request.Headers.GetHeader("X-AThumbNail-Local") == "models" &&
            IsEditor(((CoreWebView2)sender).Source)) {
            SendHoplite(env, args);
            return;
        }
        var file = Files.GetEntry(filename);
        if (file == null && filename == "favicon.ico") file = Files.GetEntry("editor/icon.svg");
        if (file == null || args.Request.Method != "GET") {
            args.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
            return;
        }
        string type;
        if (!ContentTypes.TryGetValue(Path.GetExtension(file.Name).ToLowerInvariant(), out type)) type = "application/octet-stream";
        // WebView reads the response after this handler returns. Give every
        // request its own seekable stream independent of the zip cursor.
        var stream = new MemoryStream((int)file.Length);
        using (Stream entry = file.Open()) entry.CopyTo(stream);
        stream.Position = 0;
        args.Response = env.CreateWebResourceResponse(stream, 200, "OK",
            "Content-Type: " + type + "\r\nContent-Length: " + stream.Length +
            (filename == "editor/index.html" ? "\r\nCross-Origin-Opener-Policy: same-origin\r\nCross-Origin-Embedder-Policy: credentialless" : "") +
            "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
    }
}

internal sealed class Window : Form {
    readonly WebView2 view;
    readonly string initial;
    readonly DesktopIntegration desktop;
    readonly ProjectInbox projects = new ProjectInbox();
    readonly ProjectLibrary projectLibrary = new ProjectLibrary(Program.Home);
    readonly ProjectDocuments documents = new ProjectDocuments(Program.Home);
    readonly ProjectPipe channel = new ProjectPipe();
    readonly Queue<string> waiting = new Queue<string>();
    bool editorReady;
    string currentIcon = "default";
    static CoreWebView2Environment environment;
    static string lastFolder = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures);
    bool closing, allowClose, restarting, installing;
    TaskCompletionSource<bool> flushed;
    CancellationTokenSource update;
    string updateTicket;

    internal Window(string project, bool portable) {
        desktop = portable ? null : DesktopIntegration.ForUser();
        initial = Library.Home + (project == null ? "" : "#open-" + projects.Add(project));
        Text = Program.Title;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(16, 17, 20);
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        MinimumSize = new Size(720, 520);
        Size = new Size(Math.Min(1600, area.Width), Math.Min(1000, area.Height));
        if (area.Width <= 1680) WindowState = FormWindowState.Maximized;
        view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        Controls.Add(view);
        Shown += Start;
        FormClosing += CloseEditor;
        FormClosed += delegate { if (update != null) update.Cancel(); channel.Dispose(); projects.Dispose(); if (Icon != null) Icon.Dispose(); };
    }
    bool ActivateProject(string path) {
        if (closing || IsDisposed || Disposing) return false;
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Activate();
        if (path == null) return true;
        if (waiting.Count >= 8) return false;
        try { waiting.Enqueue(projects.Add(path)); Deliver(); return true; }
        catch (Exception) { return false; }
    }
    void Deliver() {
        if (!editorReady || !Library.IsEditor(view.CoreWebView2.Source)) return;
        while (waiting.Count != 0) {
            view.CoreWebView2.PostWebMessageAsString("project:open:" + waiting.Peek());
            waiting.Dequeue();
        }
    }
    async void SendUpdate(CoreWebView2 core, CoreWebView2WebResourceRequestedEventArgs e, ReleaseFile file) {
        using (var deferral = e.GetDeferral())
        using (var task = new CancellationTokenSource(TimeSpan.FromMinutes(4))) {
            update = task;
            updateTicket = file.Ticket;
            var progress = new Progress<int>(n => {
                if (update != task || task.IsCancellationRequested || IsDisposed || closing) return;
                try {
                    if (Library.IsEditor(core.Source)) core.PostWebMessageAsString("update:bytes:" + file.Ticket + ":" + n);
                } catch (Exception) { task.Cancel(); }
            });
            try {
                var data = await Task.Run(() => file.Fetch(task.Token, file.IsRecord ? null : progress));
                if (task.IsCancellationRequested || IsDisposed || closing || !Library.IsEditor(core.Source)) {
                    data.Dispose();
                    throw new OperationCanceledException();
                }
                if (file.IsInstall) {
                    installing = true;
                    try {
                        using (data) await Task.Run(() => desktop.Install(file, data, task.Token));
                        PostDesktopState();
                        e.Response = core.Environment.CreateWebResourceResponse(null, 204, "Updated", "Cache-Control: no-store");
                    } catch (Exception ex) {
                        e.Response = core.Environment.CreateWebResourceResponse(null,
                            ex is InvalidDataException ? 422 : 409, "Not installed", "Cache-Control: no-store");
                    } finally { installing = false; }
                    return;
                }
                // Portable downloads remain browser-managed and are verified
                // by the renderer before the user chooses a save location.
                e.Response = core.Environment.CreateWebResourceResponse(data, 200, "OK",
                    (file.IsRecord ? "Content-Type: application/json\r\nX-AThumbNail-Version: " + file.RecordVersion :
                     "Content-Type: application/octet-stream") + "\r\nContent-Length: " + data.Length +
                    "\r\nCache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin\r\nX-Content-Type-Options: nosniff");
            } catch (Exception) {
                if (!IsDisposed && !closing) {
                    try { e.Response = core.Environment.CreateWebResourceResponse(null, 502, "Download failed", "Cache-Control: no-store"); }
                    catch (Exception) { /* WebView is shutting down. */ }
                }
            } finally {
                update = null;
                updateTicket = null;
            }
        }
    }
    async void ServeLibrary(CoreWebView2 core, CoreWebView2WebResourceRequestedEventArgs e, string action) {
        const string headers = "Cache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin\r\nX-Content-Type-Options: nosniff";
        using (var deferral=e.GetDeferral()) {
            try {
                var req=e.Request;
                if (!Library.IsEditor(core.Source) || !req.Headers.Contains("X-AThumbNail-Local") ||
                    req.Headers.GetHeader("X-AThumbNail-Local")!="library") throw new IOException();
                string text=null,id=action.StartsWith("item/",StringComparison.Ordinal)?action.Substring(5):null;
                if (action.StartsWith("document/",StringComparison.Ordinal)&&!closing) {
                    string op=action.Substring(9),path=null,rev=null;
                    bool saveAs=op=="save-as",choosing=saveAs||op=="open";
                    if (choosing&&req.Method=="POST") {
                        await Task.Yield();
                        using (FileDialog picker=saveAs?(FileDialog)new SaveFileDialog():new OpenFileDialog()) {
                            picker.Title=saveAs?Local("保存封面工程","Save thumbnail project"):Local("打开工程","Open project");
                            picker.Filter="AThumbNail (*.athumb)|*.athumb";
                            if (!saveAs) picker.Filter+="|JSON / CuteCube (*.json;*.cccover)|*.json;*.cccover";
                            picker.InitialDirectory=lastFolder;
                            picker.RestoreDirectory=true;
                            picker.DefaultExt="athumb";
                            if (saveAs&&req.Headers.Contains("X-Project-Name")) {
                                string suggested=Uri.UnescapeDataString(req.Headers.GetHeader("X-Project-Name"));
                                if (suggested.Length<130&&suggested.IndexOfAny(Path.GetInvalidFileNameChars())<0&&
                                    suggested.EndsWith(".athumb",StringComparison.OrdinalIgnoreCase))picker.FileName=suggested;
                            }
                            if (closing||picker.ShowDialog(this)!=DialogResult.OK) {
                                e.Response=core.Environment.CreateWebResourceResponse(null,204,"No Content",headers);
                                return;
                            }
                            path=picker.FileName;
                            lastFolder=Path.GetDirectoryName(path);
                        }
                        if (!saveAs&&Regex.IsMatch(path,@"\.(cccover|json)\z",RegexOptions.IgnoreCase)) {
                            var import=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read);
                            if(import.Length>ProjectInbox.Limit){import.Dispose();throw new InvalidDataException();}
                            e.Response=core.Environment.CreateWebResourceResponse(import,200,"OK",headers+
                                "\r\nContent-Type: application/json\r\nContent-Length: "+import.Length);
                            return;
                        }
                        path=ProjectInbox.Resolve(path);
                        if(saveAs)rev=ProjectDocuments.Stamp(path);
                    } else if (op.StartsWith("read/",StringComparison.Ordinal)&&req.Method=="GET") {
                        path=documents.GrantedPath(op.Substring(5));
                    } else if (op.StartsWith("save/",StringComparison.Ordinal)&&req.Method=="POST"&&req.Headers.Contains("X-Project-Revision")) {
                        path=documents.GrantedPath(op.Substring(5));
                        rev=req.Headers.GetHeader("X-Project-Revision");
                        if (rev=="new")throw new IOException();
                    } else throw new IOException();
                    if (rev!=null) text=await documents.Save(path,rev,req.Content);
                    else {
                        var file=ProjectDocuments.Read(path);
                        try {
                            string grant=documents.Describe(path);
                            e.Response=core.Environment.CreateWebResourceResponse(file,200,"OK",headers+
                                "\r\nX-Project-File: "+grant+"\r\nContent-Type: application/json\r\nContent-Length: "+file.Length);
                            return;
                        } catch { file.Dispose();throw; }
                    }
                }
                else if (req.Method=="GET" && action=="status") text=projectLibrary.Folder;
                else if (req.Method=="GET" && action=="list") text=await Task.Run(()=>projectLibrary.List());
                else if (req.Method=="POST" && action=="choose" && !closing) {
                    await Task.Yield();
                    using (var picker=new FolderBrowserDialog()) {
                        picker.Description=Local("选择工程默认保存位置。将使用 AThumbNail Projects 子文件夹。",
                            "Choose where to save your projects. Files go in the AThumbNail Projects subfolder.");
                        picker.SelectedPath=projectLibrary.Folder.Length>0?projectLibrary.Folder:
                            Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
                        if (!closing && picker.ShowDialog(this)==DialogResult.OK) {
                            projectLibrary.Choose(picker.SelectedPath);
                            text=projectLibrary.Folder;
                        }
                    }
                } else if (req.Method=="GET" && ProjectLibrary.Valid(id)) {
                    var file=projectLibrary.Open(id);
                    e.Response=core.Environment.CreateWebResourceResponse(file,200,"OK",headers+
                        "\r\nContent-Type: application/json\r\nContent-Length: "+file.Length);
                    return;
                } else if (req.Method=="POST" && ProjectLibrary.Valid(id)) {
                    await projectLibrary.Write(id,req.Content);
                } else throw new IOException();
                if (text==null) e.Response=core.Environment.CreateWebResourceResponse(null,204,"No Content",headers);
                else {
                    byte[] bytes=Encoding.UTF8.GetBytes(text);
                    e.Response=core.Environment.CreateWebResourceResponse(new MemoryStream(bytes),200,"OK",headers+
                        "\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: "+bytes.Length);
                }
            } catch (Exception ex) {
                if (!IsDisposed) e.Response=core.Environment.CreateWebResourceResponse(null,
                    ex is DocumentConflict?409:ex is InvalidDataException?413:404,"Unavailable",headers);
            }
        }
    }
    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
        if (e.Request.Uri == Library.Origin + "/local/maps") {
            WorldMaps.Serve((CoreWebView2)sender, e);
            return;
        }
        const string libraryPrefix = Library.Origin + "/local/library/";
        if (e.Request.Uri.StartsWith(libraryPrefix, StringComparison.Ordinal)) {
            ServeLibrary((CoreWebView2)sender,e,e.Request.Uri.Substring(libraryPrefix.Length));
            return;
        }
        const string updatePrefix = Library.Origin + "/local/update/";
        if (e.Request.Uri.StartsWith(updatePrefix, StringComparison.Ordinal)) {
            var source = (CoreWebView2)sender;
            string path = e.Request.Uri.Substring(updatePrefix.Length);
            var file = e.Request.Method == "GET" ? ReleaseFile.Parse(path) :
                e.Request.Method == "POST" && desktop != null && desktop.CanInstall ? ReleaseFile.ParseInstall(path) : null;
            if (file != null && Library.IsEditor(source.Source) && !closing && update == null &&
                e.Request.Headers.Contains("X-AThumbNail-Local") && e.Request.Headers.GetHeader("X-AThumbNail-Local") == "update")
                SendUpdate(source, e, file);
            else e.Response = source.Environment.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
            return;
        }
        const string prefix = Library.Origin + "/local/project/";
        if (!e.Request.Uri.StartsWith(prefix, StringComparison.Ordinal)) {
            Library.Serve(sender, e);
            return;
        }
        var core = (CoreWebView2)sender;
        var request = e.Request;
        string id = request.Uri.Substring(prefix.Length);
        int status = 404;
        if (Library.IsEditor(core.Source) && request.Method == "GET" &&
            request.Headers.Contains("X-AThumbNail-Local") && request.Headers.GetHeader("X-AThumbNail-Local") == "project" &&
            Regex.IsMatch(id, "^[0-9a-f]{32}$")) {
            try {
                Stream file = projects.Open(id);
                if (file != null) {
                    string grant="";
                    try { grant="\r\nX-Project-File: "+documents.Describe(projects.OpenedPath(id)); }
                    catch (Exception) { /* Keep read-only imports available. */ }
                    e.Response = core.Environment.CreateWebResourceResponse(file, 200, "OK",
                        "Content-Type: application/octet-stream\r\nContent-Length: " + file.Length +
                        "\r\nCache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin\r\nX-Content-Type-Options: nosniff"+grant);
                    return;
                }
            } catch (InvalidDataException) { status = 413; }
            catch (Exception) { status = 404; }
        }
        e.Response = core.Environment.CreateWebResourceResponse(null, status,
            status == 413 ? "Content Too Large" : "Not Found", "Cache-Control: no-store");
    }
    void PostDesktopState() {
        view.CoreWebView2.PostWebMessageAsString("desktop:state:" + (desktop == null ? "portable" : desktop.State));
    }
    private bool english;
    // Fixed destination, no cookies, paths, project data or system identifier.
    // Serialize a later opt-out behind any in-flight request, off the UI thread.
    private Task activityQueue = Task.FromResult(0);
    private DateTime nextActivity = DateTime.MinValue;
    private void Activity(string message) {
        var match = Regex.Match(message, @"\Aactivity:(use|clear):([a-f0-9]{32})\z");
        if (!match.Success) return;
        bool clear = match.Groups[1].Value == "clear";
        string id = match.Groups[2].Value;
        if (!clear && DateTime.UtcNow < nextActivity) return;
        nextActivity = clear ? DateTime.MinValue : DateTime.UtcNow.AddSeconds(60);
        activityQueue = activityQueue.ContinueWith(_ => {
            try {
                var req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create("https://amosgame.com/athumbnail/api/desktop-active");
                req.Method = "POST"; req.ContentLength = 0;
                req.AllowAutoRedirect = false;
                req.Timeout = req.ReadWriteTimeout = 4500;
                req.Headers["X-Ath-Session"] = id;
                if (clear) req.Headers["X-Ath-Forget"] = "1";
                using (req.GetResponse()) {}
            } catch (System.Net.WebException e) {
                if (e.Response != null) e.Response.Close();
            } catch (Exception) { /* An offline editor works as usual. */ }
        }, TaskScheduler.Default);
    }
    void SelectIcon(string key) {
        try {
            if (currentIcon != key) {
                Icon next;
                if (key == "default") next = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                else {
                    byte[] data = DesktopIntegration.IconResource(key);
                    if (data == null) return;
                    using (var input = new MemoryStream(data))
                    using (var image = new Icon(input)) next = (Icon)image.Clone();
                }
                Icon old = Icon; Icon = next; currentIcon = key;
                if (old != null) old.Dispose();
            }
            if (desktop != null && !installing) desktop.UpdateIcon(key);
        } catch (Exception) {
            if (editorReady && !IsDisposed) view.CoreWebView2.PostWebMessageAsString("desktop:icon-failed");
        }
    }
    private string Local(string zh, string en) { return english ? en : zh; }
    private string DialogTitle { get { return Local(Program.Title, "AThumbNail (Beta)"); } }
    void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs args) {
        if (!Library.IsEditor(args.Source) || !Library.IsEditor(view.CoreWebView2.Source)) return;
        string message;
        try { message = args.TryGetWebMessageAsString(); } catch (Exception) { return; }
        if (message == null) return;
        if (message == "cover:saved" && flushed != null) flushed.TrySetResult(true);
        if (message == "cover:failed" && flushed != null) flushed.TrySetResult(false);
        if (closing) return;
        if (update != null && message == "update:cancel:" + updateTicket) {
            update.Cancel();
            return;
        }
        if (message == "desktop:language:en" || message == "desktop:language:zh-CN") {
            english = message == "desktop:language:en";
        } else if (message == "desktop:ready") {
            editorReady = true;
            PostDesktopState();
            Deliver();
        } else if (editorReady && message.StartsWith("activity:", StringComparison.Ordinal)) {
            Activity(message);
        } else if (editorReady && message.StartsWith("desktop:icon:", StringComparison.Ordinal)) {
            SelectIcon(message.Substring("desktop:icon:".Length));
        } else if (Regex.IsMatch(message, "^project:done:[a-f0-9]{32}$")) {
            projects.Finish(message.Substring("project:done:".Length));
        } else if (desktop != null && !installing) {
            if (message == "update:restart" && desktop.CanRestart) {
                restarting = true;
                Close();
            } else if (message == "desktop:repair") {
                desktop.Configure(true);
                SelectIcon(currentIcon);
                PostDesktopState();
            } else if (message == "desktop:remove") {
                if (MessageBox.Show(this, Local("移除 AThumbNail 创建的桌面快捷方式和 .athumb 打开方式？工程、草稿和本机程序副本会保留。",
                    "Remove AThumbNail's desktop shortcut and .athumb file association? Your projects, drafts and local copy of the app will be kept."),
                    DialogTitle, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2)
                    == DialogResult.Yes) desktop.Remove();
                PostDesktopState();
            } else if (message == "desktop:defaults") {
                OpenLink(Environment.OSVersion.Version.Build >= 22000
                    ? "ms-settings:defaultapps?registeredAppUser=AThumbNail" : "ms-settings:defaultapps");
            }
        }
    }
    async void Start(object sender, EventArgs e) {
        try {
            Task listening = channel.Listen(ActivateProject);
            if (listening.IsFaulted) channel.Dispose();
            while (environment == null) {
                try {
                    environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Home, "Profile"));
                } catch (WebView2RuntimeNotFoundException) {
                    if (IsDisposed) return;
                    using (var help = new RuntimeHelp(() => RuntimeHelp.Install(Program.Home), OpenLink)) {
                        if (help.ShowDialog(this) != DialogResult.Retry) {
                            allowClose = true; Close(); return;
                        }
                    }
                }
                if (IsDisposed) return;
            }
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            CoreWebView2 core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.AddWebResourceRequestedFilter(Library.Origin + "/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += Serve;
            core.DocumentTitleChanged += delegate {
                if (String.IsNullOrWhiteSpace(core.DocumentTitle)) return;
#if PREVIEW_BUILD
                Text = core.DocumentTitle.Replace("（测试版）", "（功能预览版）").Replace("(Beta)", "(Preview)");
#else
                Text = core.DocumentTitle;
#endif
            };
            core.DownloadStarting += Save;
            core.NewWindowRequested += delegate(object o, CoreWebView2NewWindowRequestedEventArgs a) {
                a.Handled = true;
                if (a.IsUserInitiated) Route(a.Uri);
            };
            core.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs a) {
                if (!Library.IsEditor(a.Uri)) {
                    a.Cancel = true;
                    if (a.IsUserInitiated) Route(a.Uri);
                }
            };
            core.WebMessageReceived += Receive;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                "if(self===top&&location.origin==='" + Library.Origin + "'){" +
#if PREVIEW_BUILD
                "Object.defineProperty(window,'athPreviewBuild',{value:1});" +
#endif
                "Object.defineProperty(window,'athRenderTier',{value:" +
                Program.RenderTier() + "});Object.defineProperty(window,'athProjectLibrary',{value:1});Object.defineProperty(window,'athDocuments',{value:1});}");
            if (IsDisposed) return;
            if (desktop != null) desktop.Configure(false);
            core.Navigate(initial);
        } catch (Exception error) {
            MessageBox.Show("编辑器未能启动。\nCould not start the editor.\n" + error.Message, Program.Title);
            allowClose = true; Close();
        }
    }
    void OpenLink(string url) {
        try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(url) { UseShellExecute = true }); }
        catch (Exception error) { MessageBox.Show(error.Message, Program.Title); }
    }
    void Route(string url) {
        Uri uri;
        if (!Uri.TryCreate(url, UriKind.Absolute, out uri) || uri.Scheme != Uri.UriSchemeHttps) return;
        if (!url.StartsWith(Library.Origin + "/", StringComparison.Ordinal) && String.IsNullOrEmpty(uri.UserInfo))
            BeginInvoke(new Action(delegate { OpenLink(uri.AbsoluteUri); }));
    }
    void Save(object sender, CoreWebView2DownloadStartingEventArgs args) {
        var deferral = args.GetDeferral();
        args.Handled = true;
        BeginInvoke(new Action(delegate {
            try {
                using (var dialog = new SaveFileDialog()) {
                    string filename = Path.GetFileName(args.ResultFilePath);
                    string extension = Path.GetExtension(filename).ToLowerInvariant();
                    if (extension == ".exe" && !Regex.IsMatch(filename, @"^AThumbNail-[0-9]+\.[0-9]+\.[0-9]+-win-x64\.exe$")) { args.Cancel = true; return; }
                    if (!Regex.IsMatch(extension, @"^\.(athumb|cccover|jpg|jpeg|png|webp|zip|mcpack|psd|wav|ogg|gif|webm|mp3|json|csv|litematic|nbt|exe)$")) {
                        args.Cancel = true;
                        MessageBox.Show(Local("请在视频封面中选择支持的导出格式。", "Choose a supported export format in the editor."), DialogTitle);
                        return;
                    }
                    dialog.Title = extension == ".athumb" ? Local("保存封面工程", "Save thumbnail project") : Local("保存到电脑", "Save to computer");
                    dialog.FileName = filename;
                    dialog.InitialDirectory = lastFolder;
                    dialog.Filter = extension.Substring(1).ToUpperInvariant() + " (*" + extension + ")|*" + extension;
                    dialog.DefaultExt = extension.TrimStart('.');
                    dialog.RestoreDirectory = true;
                    if (dialog.ShowDialog(this) != DialogResult.OK) { args.Cancel = true; return; }
                    args.ResultFilePath = dialog.FileName;
                    lastFolder = Path.GetDirectoryName(dialog.FileName);
                    var transfer = args.DownloadOperation;
                    transfer.StateChanged += delegate {
                        if (transfer.State == CoreWebView2DownloadState.Interrupted && !IsDisposed)
                            BeginInvoke(new Action(delegate { MessageBox.Show(Local("保存中断，请检查目标文件夹和可用空间后重试。", "Saving was interrupted. Check the destination and free disk space, then try again."), DialogTitle); }));
                    };
                }
            } catch (Exception error) {
                args.Cancel = true; MessageBox.Show(Local("保存失败。\n", "Save failed.\n") + error.Message, DialogTitle);
            } finally { deferral.Complete(); }
        }));
    }
    async void CloseEditor(object sender, FormClosingEventArgs e) {
        if (allowClose || view.CoreWebView2 == null) return;
        e.Cancel = true;
        if (closing || installing) return;
        closing = true;
        if (update != null) update.Cancel();
        bool ok = false;
        try {
            flushed = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            await view.CoreWebView2.ExecuteScriptAsync(
                "Promise.resolve().then(()=>window.CoverStudio?.app?.closeDraft?.())" +
                ".then(()=>chrome.webview.postMessage('cover:saved'),()=>chrome.webview.postMessage('cover:failed'));void 0");
            ok = await Task.WhenAny(flushed.Task, Task.Delay(30000)) == flushed.Task && flushed.Task.Result;
        } catch (Exception) { /* The renderer may already have stopped. */ }
        flushed = null;
        if (!ok && restarting) {
            closing = restarting = false;
            MessageBox.Show(this, Local("草稿没有保存成功，已取消重启。请手动保存工程。", "Your draft could not be saved. Restart canceled. Save the project manually."), DialogTitle);
            return;
        }
        if (!ok && MessageBox.Show(this, Local("无法确认草稿已保存。仍然退出吗？选择“否”可返回并手动保存工程。", "Your draft may not be saved. Quit anyway? Choose No to go back and save manually."), DialogTitle,
            MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) {
            closing = false; return;
        }
        if (restarting) Program.Relaunch = desktop;
        allowClose = true;
        BeginInvoke(new Action(Close));
    }
}
