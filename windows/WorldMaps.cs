// Desktop-only, same-editor bridge. The key never goes to a download host.
using System;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

internal static class WorldMaps {
    const int MB = 1048576;
    static readonly string FilePath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AThumbNail", "curseforge-key.bin");
    static readonly object Gate = new object();
    static string Key(string value) {
        lock (Gate) {
            if (value != null) {
                if (value.Length == 0) { File.Delete(FilePath); return ""; }
                if (!Regex.IsMatch(value, @"\A[!-~]{1,512}\z")) throw new InvalidDataException();
                Directory.CreateDirectory(Path.GetDirectoryName(FilePath));
                byte[] protectedKey = ProtectedData.Protect(Encoding.UTF8.GetBytes(value), null, DataProtectionScope.CurrentUser);
                string tmp = FilePath + "." + Guid.NewGuid().ToString("N");
                try {
                    File.WriteAllBytes(tmp, protectedKey);
                    if (File.Exists(FilePath)) File.Replace(tmp, FilePath, null);
                    else File.Move(tmp, FilePath);
                } finally { if (File.Exists(tmp)) File.Delete(tmp); }
                return value;
            }
            if (!File.Exists(FilePath) || new FileInfo(FilePath).Length > 4096) return "";
            try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(FilePath), null, DataProtectionScope.CurrentUser)); }
            catch (CryptographicException) { return ""; }
        }
    }
    sealed class Result {
        public Stream Body;
        public string Type = "application/json";
        public int Code = 200;
        public Result(int code) { Code=code; }
        public Result(bool ok) { Body=new MemoryStream(Encoding.ASCII.GetBytes(ok ? "true" : "false")); }
        public Result(MemoryStream stream,bool archive) { Body=stream; if (archive) Type="application/zip"; }
    }
    static Result Read(string body) {
        if (body=="status") return new Result(Key(null).Length!=0);
        if (body.StartsWith("key:", StringComparison.Ordinal)) return new Result(Key(body.Substring(4)).Length!=0);
        int p=body.IndexOf(':'), length;
        Uri url;
        if (p<=0 || !Int32.TryParse(body.Substring(0,p),out length) || length<0 || length>256*MB ||
            !Uri.TryCreate(body.Substring(p+1), UriKind.Absolute, out url)) return new Result(400);
        bool api=length==0;
        for (int i=0;i<4;i++) {
            if (url.Scheme!="https" || !url.IsDefaultPort || url.UserInfo!="" || url.Fragment!="") return new Result(400);
            if (api) {
                if (url.Host!="api.curseforge.com" || !Regex.IsMatch(url.AbsolutePath,@"\A/v1/mods/(?:search|[0-9]+/files(?:/[0-9]+)?)\z")) return new Result(400);
            } else if (url.Host!="edge.forgecdn.net" && url.Host!="media.forgecdn.net" && url.Host!="mediafilez.forgecdn.net") return new Result(400);
            var req=(HttpWebRequest)WebRequest.Create(url);
            req.AllowAutoRedirect=false;
            req.Timeout=req.ReadWriteTimeout=api?20000:60000;
            req.UserAgent="AThumbNail/0.6";
            if (api) {
                string key=Key(null);
                if (key.Length==0) return new Result(428);
                req.Accept="application/json";req.Headers["x-api-key"]=key;
            }
            try {
                using (var resp=(HttpWebResponse)req.GetResponse()) {
                    int code=(int)resp.StatusCode;
                    if (!api && (code==301||code==302||code==303||code==307||code==308)) {
                        url=new Uri(url,resp.Headers["Location"]);continue;
                    }
                    int limit=api?8*MB:length;
                    if (code!=200 || resp.ContentLength>limit) return new Result(502);
                    using (var input=resp.GetResponseStream()) {
                        byte[] part=new byte[65536];int n;
                        var data=new MemoryStream();
                        while ((n=input.Read(part,0,part.Length))>0) {
                            if (data.Length+n>limit) { data.Dispose();return new Result(413); }
                            data.Write(part,0,n);
                        }
                        if (!api && data.Length!=length) { data.Dispose();return new Result(502); }
                        data.Position=0;
                        return new Result(data,!api);
                    }
                }
            } catch (WebException ex) {
                using (var error=ex.Response as HttpWebResponse) {
                    int code=error==null?0:(int)error.StatusCode;
                    return new Result(code==401||code==403||code==429?code:502);
                }
            }
        }
        return new Result(502);
    }
    internal static async void Serve(CoreWebView2 core, CoreWebView2WebResourceRequestedEventArgs e) {
        var defer=e.GetDeferral();
        try {
            var r=e.Request;var answer=new Result(403);
            if (Library.IsEditor(core.Source) && r.Method=="POST" && r.Headers.Contains("X-AThumbNail-Local") &&
                r.Headers.GetHeader("X-AThumbNail-Local")=="maps" && r.Content!=null) {
                var bytes=new byte[4097];int offset=0,n;
                var stream=r.Content;
                while (offset<bytes.Length && (n=stream.Read(bytes,offset,bytes.Length-offset))>0) offset+=n;
                if (offset>4096) answer.Code=413;
                else {
                    string text=Encoding.UTF8.GetString(bytes,0,offset);
                    answer=await Task.Run(()=>Read(text));
                }
            }
            e.Response=core.Environment.CreateWebResourceResponse(answer.Body,answer.Code,answer.Code==200?"OK":"Unavailable",
                "Content-Type: "+answer.Type+"\r\nCache-Control: no-store\r\nCross-Origin-Resource-Policy: same-origin");
        } catch { try {e.Response=core.Environment.CreateWebResourceResponse(null,502,"Unavailable","Cache-Control: no-store");} catch {} }
        finally { defer.Complete(); }
    }
}