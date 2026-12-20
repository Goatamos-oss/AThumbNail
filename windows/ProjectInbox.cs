// Explorer launches a second copy with one quoted .athumb path. Forward it
// to the current user's editor instead of racing for the same WebView profile.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading.Tasks;

internal sealed class ProjectInbox : IDisposable {
    internal const long Limit = 145L * 1024 * 1024;
    sealed class Project {
        internal string Path;
        internal FileStream Stream;
    }
    // Only native commands mint these opaque tickets. The web view can
    // consume one selected file once, and cannot supply a path to the host.
    readonly Dictionary<string, Project> pending = new Dictionary<string, Project>();
    internal static string Resolve(string value) {
        if (String.IsNullOrWhiteSpace(value) || value.Length > 32767 || value.IndexOfAny(Path.GetInvalidPathChars()) >= 0)
            throw new InvalidDataException("请选择一个本机 .athumb 工程。");
        string path = Path.GetFullPath(value);
        if (path.Length < 4 || path[1] != ':' || path[2] != '\\' || path.IndexOf(':', 2) != -1 ||
                !String.Equals(Path.GetExtension(path), DesktopIntegration.Extension, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("请从本机打开 .athumb 文件。其他格式请从「工程」导入。");
        return path;
    }
    internal string Add(string path) {
        if (pending.Count >= 8) throw new IOException("正在打开多个工程，请稍后再试。");
        string id = Guid.NewGuid().ToString("N");
        pending.Add(id, new Project { Path = Resolve(path) });
        return id;
    }
    internal Stream Open(string id) {
        Project item;
        if (!pending.TryGetValue(id, out item) || item.Stream != null) return null;
        var file = new FileStream(item.Path, FileMode.Open, FileAccess.Read, FileShare.Read);
        try {
            if (file.Length > Limit) throw new InvalidDataException("单个工程不能超过 145 MB");
            item.Stream = file;
            return file;
        } catch { file.Dispose(); throw; }
    }
    internal string OpenedPath(string id) {
        Project item;
        if (!pending.TryGetValue(id,out item) || item.Stream==null) throw new IOException();
        return item.Path;
    }
    internal void Finish(string id) {
        Project item;
        if (!pending.TryGetValue(id, out item)) return;
        pending.Remove(id);
        if (item.Stream != null) item.Stream.Dispose();
    }
    public void Dispose() {
        foreach (var item in pending.Values) if (item.Stream != null) item.Stream.Dispose();
        pending.Clear();
    }
}

internal sealed class ProjectPipe : IDisposable {
    const int MaxBytes = 65534;
    static readonly SecurityIdentifier Owner = WindowsIdentity.GetCurrent().User;
#if PREVIEW_BUILD
    const string Prefix = "AThumbNail-Preview.Projects.";
#else
    const string Prefix = "AThumbNail.Projects.";
#endif
    static readonly string Name = Prefix + Owner.Value + "." + Process.GetCurrentProcess().SessionId;
    static readonly Encoding Unicode = new UnicodeEncoding(false, false, true);
    readonly string endpoint;
    internal ProjectPipe() : this(Name) { }
    internal ProjectPipe(string instance) { endpoint = instance; }
    readonly object connectionGate = new object();
    NamedPipeServerStream server;
    volatile bool closed;
    static async Task<byte[]> Read(Stream pipe, int size) {
        byte[] data = new byte[size];
        int offset = 0;
        while (offset < size) {
            int n = await pipe.ReadAsync(data, offset, size - offset).ConfigureAwait(false);
            if (n == 0) throw new EndOfStreamException();
            offset += n;
        }
        return data;
    }
    static async Task<string> Request(Stream pipe) {
        int size = BitConverter.ToInt32(await Read(pipe, 4).ConfigureAwait(false), 0);
        if (size < 0 || size > MaxBytes || (size & 1) != 0) throw new InvalidDataException();
        if (size == 0) return null;
        return ProjectInbox.Resolve(Unicode.GetString(await Read(pipe, size).ConfigureAwait(false)));
    }
    internal static bool Forward(string path) { return Forward(path, Name); }
    internal static bool Forward(string path, string name) {
        try {
            using (var client = new NamedPipeClientStream(".", name, PipeDirection.InOut,
                    PipeOptions.Asynchronous, TokenImpersonationLevel.Identification)) {
                client.Connect(2400);
                byte[] data = Unicode.GetBytes(path ?? "");
                if (data.Length > MaxBytes) return false;
                byte[] prefix = BitConverter.GetBytes(data.Length);
                if (!client.WriteAsync(prefix, 0, 4).Wait(1500)) return false;
                if (data.Length > 0 && !client.WriteAsync(data, 0, data.Length).Wait(1500)) return false;
                var reply = Read(client, 1);
                return reply.Wait(3000) && reply.Result[0] == 1;
            }
        } catch (Exception) { return false; }
    }
    // Called on the WinForms UI thread. Keep the editor usable even when
    // a local policy disables named pipes.
    internal async Task Listen(Func<string, bool> accept) {
        var permissions = new PipeSecurity();
        permissions.SetAccessRuleProtection(true, false);
        permissions.AddAccessRule(new PipeAccessRule(Owner, PipeAccessRights.FullControl, AccessControlType.Allow));
        while (!closed) {
            bool failed = false;
            try {
                // Publish the next server atomically with respect to Dispose. The first
                // reply can reach the client before this task starts listening again.
                NamedPipeServerStream stream;
                lock (connectionGate) {
                    if (closed) return;
                    server = stream = new NamedPipeServerStream(endpoint, PipeDirection.InOut, 1, PipeTransmissionMode.Byte,
                        PipeOptions.Asynchronous, 1024, 65536, permissions);
                }
                using (stream) {
                    await stream.WaitForConnectionAsync();
                    if (closed) return;
                    var path = Request(stream);
                    if (await Task.WhenAny(path, Task.Delay(3000)) != path || closed) continue;
                    bool ok = accept(await path);
                    var result = new byte[] { (byte)(ok ? 1 : 0) };
                    await stream.WriteAsync(result, 0, result.Length);
                }
            } catch (UnauthorizedAccessException) { return; }
            catch (ObjectDisposedException) { return; }
            catch (Exception) { failed = true; }
            if (failed && !closed) await Task.Delay(150);
        }
    }
    public void Dispose() {
        NamedPipeServerStream active;
        lock (connectionGate) {
            closed = true;
            active = server;
            server = null;
        }
        if (active != null) active.Dispose();
    }
}
