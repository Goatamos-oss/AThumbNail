// The only directory entry point is the Windows folder picker in Window.
// A project ID is not a relative path. Catalog metadata lives on the first
// line of each standard .athumb, in the same atomic replacement as the body.
using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

internal sealed class ProjectLibrary {
    const string Prefix = "{\"athumbnailLibrary\":\"";
    const string Format = "\"format\":\"athumbnail\",\"version\":1,";
    const int MaxHeader = 1024 * 1024;
    const string DirectoryName = "AThumbNail Projects";
    readonly string preference;
    internal string Folder { get; private set; }
    internal ProjectLibrary(string home) {
        preference = Path.Combine(home,"project-folder.txt");
        Folder = "";
        try {
            if (new FileInfo(preference).Length < 65536 && Plain(preference)) {
                string p = File.ReadAllText(preference, Encoding.UTF8);
                if (Local(p) && Path.GetFileName(p) == DirectoryName) Folder = p;
            }
        } catch (Exception) { /* Allow choosing a new location. */ }
    }
    static bool Local(string path) {
        return path != null && Regex.IsMatch(path, @"^[A-Za-z]:\\") &&
            String.Equals(Path.GetFullPath(path), path, StringComparison.OrdinalIgnoreCase);
    }
    static bool Plain(string path) {
        return (File.GetAttributes(path) & FileAttributes.ReparsePoint) == 0;
    }
    internal static bool Valid(string id) {
        return id != null && Regex.IsMatch(id, @"\Ap[0-9a-f]{32}\z");
    }
    static void ReplaceFile(string temp, string target) {
        if (File.Exists(target)) {
            if (!Plain(target)) throw new IOException();
            File.Replace(temp, target, null);
        } else File.Move(temp, target);
    }
    internal void Choose(string selection) {
        string path = Path.GetFullPath(selection);
        if (!Local(path) || !Directory.Exists(path) || !Plain(path)) throw new IOException();
        if (!String.Equals(Path.GetFileName(path),DirectoryName,StringComparison.OrdinalIgnoreCase))
            path = Path.Combine(path, DirectoryName);
        Directory.CreateDirectory(path);
        if (!Plain(path)) throw new IOException();
        string probe = Path.Combine(path,Guid.NewGuid().ToString("N")+".tmp");
        using (var f = new FileStream(probe, FileMode.CreateNew,FileAccess.Write,FileShare.None,16,FileOptions.DeleteOnClose)) {}
        Directory.CreateDirectory(Path.GetDirectoryName(preference));
        string temp = preference + "." + Guid.NewGuid().ToString("N");
        try {
            File.WriteAllText(temp,path, new UTF8Encoding(false));
            ReplaceFile(temp,preference);
            Folder = path;
        } finally { if (File.Exists(temp)) File.Delete(temp); }
    }
    void CheckFolder() {
        if (Folder.Length==0 || !Directory.Exists(Folder) || !Plain(Folder)) throw new IOException();
    }
    string Target(string id) {
        CheckFolder();
        if (!Valid(id)) throw new IOException();
        return Path.Combine(Folder, id+".athumb");
    }
    static string Header(Stream file) {
        if (file.Length>ProjectInbox.Limit) throw new InvalidDataException();
        using (var line=new MemoryStream()) {
            byte[] buffer=new byte[4096];
            while (line.Length<MaxHeader) {
                int n=file.Read(buffer,0,buffer.Length);
                if (n==0) break;
                int end=Array.IndexOf(buffer,(byte)10,0,n);
                line.Write(buffer,0,end<0?n:end);
                if (end<0) continue;
                string value=Encoding.ASCII.GetString(line.ToArray());
                if (!value.StartsWith(Prefix,StringComparison.Ordinal) || !value.EndsWith("\",",StringComparison.Ordinal)) break;
                string meta=value.Substring(Prefix.Length,value.Length-Prefix.Length-2);
                if (meta.Length==0 || !Regex.IsMatch(meta,@"\A[A-Za-z0-9+/]+=*\z")) break;
                file.Position=line.Length+1;
                var check=new byte[Format.Length];
                if (file.Read(check,0,check.Length)!=check.Length || Encoding.ASCII.GetString(check)!=Format) break;
                file.Position=0;
                return meta;
            }
        }
        throw new InvalidDataException();
    }
    internal FileStream Open(string id) {
        string path=Target(id);
        if (!Plain(path)) throw new IOException();
        var file=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete);
        try { Header(file);return file; }
        catch { file.Dispose();throw; }
    }
    internal string List() {
        CheckFolder();
        var text=new StringBuilder();
        foreach (var path in Directory.EnumerateFiles(Folder,"p*.athumb",SearchOption.TopDirectoryOnly)) {
            string id=Path.GetFileNameWithoutExtension(path);
            if (!Valid(id) || !Plain(path)) continue;
            try {
                using (var file=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete)) {
                    string meta=Header(file);
                    text.Append(id).Append(' ').Append(meta).Append('\n');
                }
            } catch (IOException) { }
              catch (InvalidDataException) { }
              catch (UnauthorizedAccessException) { }
        }
        return text.ToString();
    }
    internal async Task Write(string id, Stream content) {
        string path=Target(id);
        if(content==null)throw new InvalidDataException();
        if(content.CanSeek)content.Position=0;
        string temp=Path.Combine(Folder,"."+Guid.NewGuid().ToString("N")+".tmp");
        try {
            using (var output=new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,65536,true)) {
                byte[] buffer=new byte[128*1024];
                int n;
                // WebView2 owns the input COM stream. Read it on the UI
                // thread, yielding between blocks for disk writes.
                while ((n=content.Read(buffer,0,buffer.Length))>0) {
                    if (output.Position+n>ProjectInbox.Limit) throw new InvalidDataException();
                    await output.WriteAsync(buffer,0,n);
                }
                await output.FlushAsync();
                output.Position=0;Header(output);
            }
            if (File.Exists(path)) using (var prior=Open(id)) {}
            ReplaceFile(temp,path);
        } finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}

// File grants are local to this Windows account. The renderer can request
// a dialog, or present an opaque grant made by the dialog / Explorer. No
// Windows path supplied in an .athumb or by JavaScript is accepted here.
internal sealed class DocumentConflict : IOException {}
internal sealed class ProjectDocuments {
    readonly string folder;
    readonly System.Collections.Generic.Dictionary<string,string> grants =
        new System.Collections.Generic.Dictionary<string,string>();
    readonly System.Collections.Generic.HashSet<string> saving =
        new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
    bool loaded;
    internal ProjectDocuments(string home) { folder=Path.Combine(home,"document-links"); }
    internal static bool Valid(string id) { return id!=null && Regex.IsMatch(id,@"\A[a-f0-9]{32}\z"); }
    static void Plain(string path) {
        if ((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0) throw new IOException();
    }
    static string Local(string path) {
        string full=ProjectInbox.Resolve(path);
        if (File.Exists(full)) Plain(full);
        return full;
    }
    void Load() {
        if (loaded) return;
        loaded=true;
        try {
            Directory.CreateDirectory(folder);
            Plain(folder);
            foreach (string item in Directory.EnumerateFiles(folder,"*.txt",SearchOption.TopDirectoryOnly)) {
                string id=Path.GetFileNameWithoutExtension(item);
                if (!Valid(id)) continue;
                try {
                    Plain(item);
                    if (new FileInfo(item).Length<65536)
                        grants[id]=ProjectInbox.Resolve(File.ReadAllText(item,Encoding.UTF8));
                } catch (Exception) { /* Ignore a stale or invalid individual link. */ }
            }
        } catch (Exception) { /* A portable session still supports Save. */ }
    }
    string Register(string path) {
        Load();
        foreach (var pair in grants)
            if (String.Equals(pair.Value,path,StringComparison.OrdinalIgnoreCase)) return pair.Key;
        string id=Guid.NewGuid().ToString("N");
        grants.Add(id,path);
        try {
            Plain(folder);
            using (var file=File.Open(Path.Combine(folder,id+".txt"),FileMode.CreateNew,FileAccess.Write,FileShare.None))
            using (var text=new StreamWriter(file,new UTF8Encoding(false))) text.Write(path);
        } catch (Exception) { /* Do not undo a successful file save if settings are read-only. */ }
        return id;
    }
    internal string GrantedPath(string id) {
        string path;
        Load();
        if (!Valid(id)||!grants.TryGetValue(id,out path)) throw new IOException();
        return Local(path);
    }
    internal static string Stamp(string path) {
        var f=new FileInfo(path);
        if (!f.Exists) return "new";
        Plain(path);
        return f.LastWriteTimeUtc.Ticks.ToString(System.Globalization.CultureInfo.InvariantCulture)+"-"+
               f.Length.ToString(System.Globalization.CultureInfo.InvariantCulture);
    }
    internal string Describe(string path) {
        path=Local(path);
        return Register(path)+":"+Stamp(path)+":"+Uri.EscapeDataString(Path.GetFileName(path));
    }
    internal static FileStream Read(string path) {
        // WebView2 can retain a completed response stream until GC. Let an
        // atomic replace retire that inode while the response finishes.
        var input=File.Open(Local(path),FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete);
        try {
            if (input.Length>ProjectInbox.Limit) throw new InvalidDataException();
            return input;
        } catch { input.Dispose(); throw; }
    }
    internal async Task<string> Save(string path,string expected,Stream input) {
        path=Local(path);
        if (!saving.Add(path)) throw new DocumentConflict();
        string temp=Path.Combine(Path.GetDirectoryName(path),"."+Guid.NewGuid().ToString("N")+".tmp");
        bool created=false;
        try {
            if (String.IsNullOrEmpty(expected)||Stamp(path)!=expected) throw new DocumentConflict();
            if (input==null) throw new InvalidDataException();
            if (input.CanSeek) input.Position=0;
            using (var output=new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,65536,true)) {
                created=true;
                byte[] buf=new byte[128*1024];
                int n;
                while ((n=input.Read(buf,0,buf.Length))>0) {
                    if (output.Position+n>ProjectInbox.Limit) throw new InvalidDataException();
                    await output.WriteAsync(buf,0,n);
                }
                await output.FlushAsync();
                const string prefix="{\"format\":\"athumbnail\",\"version\":1,";
                output.Position=0;
                if (output.Read(buf,0,prefix.Length)!=prefix.Length ||
                    Encoding.ASCII.GetString(buf,0,prefix.Length)!=prefix ||
                    output.Seek(-1,SeekOrigin.End)<prefix.Length || output.ReadByte()!='}') throw new InvalidDataException();
            }
            // Never replace a removed or externally edited document, including
            // one changed while a large payload was being written.
            if (Stamp(path)!=expected) throw new DocumentConflict();
            if (expected=="new") File.Move(temp,path);
            else File.Replace(temp,path,null);
            created=false;
            return Describe(path);
        } finally {
            saving.Remove(path);
            if (created&&File.Exists(temp)) File.Delete(temp);
        }
    }
}
