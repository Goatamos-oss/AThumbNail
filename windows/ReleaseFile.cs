// GitHub release redirects are not always readable by a browser fetch.
// Only the two public AThumbNail channels are allowed. Installation requests
// provide metadata, never source bytes, credentials, paths or launch options.
using System;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
using System.Threading;

internal sealed class ReleaseFile {
    internal readonly string Ticket;
    internal readonly Uri Url;
    internal readonly int Size;
    internal readonly string ExpectedHash, VersionText;
    internal readonly bool Website;
    internal bool IsInstall { get { return ExpectedHash != null; } }
    const int MaxBytes = 240 * 1024 * 1024;
    const string Repo = "https://github.com/Goatamos-oss/AThumbNail/releases/";
    const string VersionPattern = @"(?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){2}";
    internal const int RecordLimit = 32768;
    internal readonly bool IsRecord;
    internal string RecordVersion { get; private set; }

    // The single-file csc build has no app.config. Without this opt-in
    // Framework can select the pre-4.6 transport defaults even on a new OS.
    // Apply before the first request. Keep normal certificate validation.
    internal static void ConfigureTransport() {
        AppContext.SetSwitch("Switch.System.Net.DontEnableSchUseStrongCrypto", false);
        AppContext.SetSwitch("Switch.System.Net.DontEnableSystemDefaultTlsVersions", false);
    }
    private ReleaseFile(string ticket) {
        Ticket = ticket;
        IsRecord = true;
        Size = RecordLimit;
        Url = new Uri(Repo + "latest/download/release.json");
    }
    private ReleaseFile(string ticket, string version, int size, string hash = null, bool website = false) {
        Ticket = ticket;
        Size = size;
        ExpectedHash = hash;
        VersionText = version;
        Website = website;
        string file = "AThumbNail-" + version + "-win-x64.exe";
        Url = new Uri(website ? "https://amosgame.com/athumbnail/downloads/" + file + "?v=" + hash :
            Repo + "download/v" + version + "/" + file);
    }
    internal static ReleaseFile ParseInstall(string path) {
        if (path == null || path.Length > 165) return null;
        Match key = Regex.Match(path, @"\A([a-f0-9]{32})/install/(website|github)/(" + VersionPattern +
            @")/([1-9][0-9]{0,8})/([a-f0-9]{64})\z");
        int size;
        if (!key.Success || !Int32.TryParse(key.Groups[4].Value, out size) || size > MaxBytes) return null;
        return new ReleaseFile(key.Groups[1].Value, key.Groups[3].Value, size,
            key.Groups[5].Value, key.Groups[2].Value == "website");
    }
    internal static ReleaseFile Parse(string path) {
        if (path == null || path.Length > 72) return null;
        if (Regex.IsMatch(path, @"\A[a-f0-9]{32}/latest\z")) return new ReleaseFile(path.Substring(0, 32));
        Match key = Regex.Match(path, @"\A([a-f0-9]{32})/(" + VersionPattern + @")/([1-9][0-9]{0,8})\z");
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
    internal Uri Redirect(int hop, string location) {
        if (Website) throw new InvalidDataException();
        // The stable URL first selects a public tag. Only the exact project,
        // three-part version and fixed JSON file can be selected here.
        if (IsRecord && hop == 0) {
            Match tag = Regex.Match(location ?? "", @"\A" + Regex.Escape(Repo) +
                "download/v(" + VersionPattern + @")/release\.json\z");
            if (!tag.Success) throw new InvalidDataException();
            RecordVersion = tag.Groups[1].Value;
            return new Uri(location);
        }
        return Asset(location);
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
            if (IsRecord ? count == 0 : count != Size) throw new InvalidDataException();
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
                    url = Redirect(hop, res.Headers["Location"]);
                    continue;
                }
                if (code != 200 || (IsRecord && RecordVersion == null) || res.ContentLength > Size ||
                    (!IsRecord && res.ContentLength >= 0 && res.ContentLength != Size))
                    throw new InvalidDataException();
                using (var src = res.GetResponseStream()) return Read(src, cancel, progress);
            }
        }
        throw new InvalidDataException();
    }
}
