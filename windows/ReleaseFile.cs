// GitHub release redirects are not always readable by a browser fetch.
// This endpoint is only for the public Windows build of this repository.
// No credentials, custom URLs, output paths, or execution are accepted.
using System;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
using System.Threading;

internal sealed class ReleaseFile {
    internal readonly string Ticket;
    internal readonly Uri Url;
    internal readonly int Size;
    const int MaxBytes = 240 * 1024 * 1024;
    private ReleaseFile(string ticket, string version, int size) {
        Ticket = ticket;
        Size = size;
        Url = new Uri("https://github.com/Goatamos-oss/AThumbNail/releases/download/v" + version +
            "/AThumbNail-" + version + "-win-x64.exe");
    }
    internal static ReleaseFile Parse(string path) {
        if (path == null || path.Length > 72) return null;
        Match key = Regex.Match(path, @"\A([a-f0-9]{32})/((?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){2})/([1-9][0-9]{0,8})\z");
        int size;
        if (!key.Success || !Int32.TryParse(key.Groups[3].Value, out size) || size > MaxBytes) return null;
        return new ReleaseFile(key.Groups[1].Value, key.Groups[2].Value, size);
    }
    internal static Uri Asset(string location) {
        Uri target;
        if (!Uri.TryCreate(location, UriKind.Absolute, out target) ||
            target.Scheme != Uri.UriSchemeHttps || !target.IsDefaultPort ||
            !String.IsNullOrEmpty(target.UserInfo) || !String.IsNullOrEmpty(target.Fragment) ||
            (target.Host != "release-assets.githubusercontent.com" && target.Host != "objects.githubusercontent.com"))
            throw new InvalidDataException();
        return target;
    }
    internal MemoryStream Read(Stream src, CancellationToken cancel, IProgress<int> progress) {
        var chunk = new byte[65536];
        var output = new MemoryStream(Size);
        int reported = 0, count = 0;
        try {
            for (;;) {
                cancel.ThrowIfCancellationRequested();
                int n = src.Read(chunk, 0, Math.Min(chunk.Length, Size - count + 1));
                if (n == 0) break;
                count += n;
                if (count > Size) throw new InvalidDataException();
                output.Write(chunk, 0, n);
                if (progress != null && (count - reported >= 262144 || count == Size)) {
                    progress.Report(count);
                    reported = count;
                }
            }
            if (count != Size) throw new InvalidDataException();
            output.Position = 0;
            return output;
        } catch { output.Dispose(); throw; }
    }
    internal MemoryStream Fetch(CancellationToken cancel, IProgress<int> progress) {
        Uri url = Url;
        for (int hop = 0; hop <= 2; hop++) {
            cancel.ThrowIfCancellationRequested();
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.Method = "GET";
            req.AllowAutoRedirect = false;
            req.UseDefaultCredentials = false;
            req.UserAgent = "AThumbNail-Desktop";
            req.Timeout = 18000;
            req.ReadWriteTimeout = 25000;
            req.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
            using (cancel.Register(req.Abort))
            using (var res = (HttpWebResponse)req.GetResponse()) {
                int code = (int)res.StatusCode;
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    url = Asset(res.Headers["Location"]);
                    continue;
                }
                if (code != 200 || (res.ContentLength >= 0 && res.ContentLength != Size))
                    throw new InvalidDataException();
                using (var src = res.GetResponseStream()) return Read(src, cancel, progress);
            }
        }
        throw new InvalidDataException();
    }
}
