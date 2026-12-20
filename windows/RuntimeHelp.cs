// Runs only when the WebView2 environment reports the runtime missing.
// The dialog has to work before any HTML, profile or project can be loaded.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class RuntimeHelp : Form {
    const string SetupName = "MicrosoftEdgeWebview2Setup.exe";
    const string SetupDigest = "8D44F412D5E751FA5B8C894C4454897F575A9BE2872D6A50A50DF41BF9639309";
    const string Editor = "https://amosgame.com/athumbnail/editor/";
    const string Microsoft = "https://developer.microsoft.com/microsoft-edge/webview2/#download";
    readonly bool zh = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh";
    bool busy;
    string L(string cn, string en) { return zh ? cn : en; }

    static Button Choice(string id, string label, bool primary) {
        var b = new Button { Name=id, Text=label, AutoSize=true, AutoSizeMode=AutoSizeMode.GrowAndShrink,
            FlatStyle=FlatStyle.Flat, Margin=new Padding(0,0,9,6), Padding=new Padding(10,6,10,6),
            BackColor=primary ? Color.FromArgb(119,228,179) : Color.FromArgb(47,51,57),
            ForeColor=primary ? Color.FromArgb(9,39,31) : Color.White };
        b.FlatAppearance.BorderSize = 0;
        b.FlatAppearance.MouseOverBackColor = primary ? Color.FromArgb(155,248,207) : Color.FromArgb(66,73,81);
        return b;
    }
    static Label Line(string text, float size, FontStyle style, Color ink) {
        return new Label { AutoSize=true, UseMnemonic=false, Text=text, MaximumSize=new Size(510,0),
            Font=new Font("Segoe UI", size, style), ForeColor=ink, Margin=new Padding(0,0,0,14) };
    }
    internal RuntimeHelp(Func<int> setup, Action<string> open) {
        Text = "AThumbNail  ·  WebView2";
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterParent;
        MinimizeBox = MaximizeBox = ShowInTaskbar = false;
        AutoSize = true;
        AutoSizeMode = AutoSizeMode.GrowAndShrink;
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(27,28,32);
        ForeColor = Color.White;
        Font = new Font("Segoe UI",10);
        Padding = new Padding(24,20,24,16);
        var pane = new FlowLayoutPanel { AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,
            FlowDirection=FlowDirection.TopDown,WrapContents=false,Margin=Padding.Empty };
        var heading = Line(L("还需要一个微软组件","One more component to start"),16, FontStyle.Bold, Color.White);
        var detail = Line(L("这台电脑未检测到 Microsoft Edge WebView2 运行时。安装需要联网，完成后会重新打开编辑器。",
            "Microsoft Edge WebView2 Runtime was not detected. Setup needs internet access. The editor will retry when setup finishes."),10,FontStyle.Regular, Color.Gainsboro);
        var status = Line("",10,FontStyle.Regular,Color.FromArgb(255,210,143));
        status.Name = "status";status.Visible = false;
        var buttons = new FlowLayoutPanel { AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,Margin=Padding.Empty,WrapContents=false };
        var install = Choice("install",L("安装并重试","Install and retry"),true);
        var retry = Choice("retry",L("已安装，重试","Retry only"),false);
        var web = Choice("web",L("使用网页版","Use web editor"),false);
        var manual = new LinkLabel { Name="manual",AutoSize=true,Margin=new Padding(0,10,0,0),
            LinkColor=Color.FromArgb(144,218,255), ActiveLinkColor=Color.White, VisitedLinkColor=Color.LightBlue,
            Text=L("手动安装或下载离线安装包 ↗","Manual setup or offline installer ↗") };
        manual.LinkClicked += delegate { open(Microsoft); };
        web.Click += delegate { open(Editor); if (!busy) DialogResult=DialogResult.Cancel; };
        retry.Click += delegate { DialogResult=DialogResult.Retry; };
        install.Click += async delegate {
            if (busy) return;
            busy = true;
            install.Enabled = retry.Enabled = manual.Enabled = false;
            status.Visible = true;
            status.Text = L("正在运行微软安装程序…","Running Microsoft setup…");
            int code;
            try { code = await Task.Run(setup); }
            catch { code = -1; }
            if (IsDisposed || Disposing) return;
            busy = false;
            if (code == 0) { DialogResult=DialogResult.Retry; return; }
            install.Enabled = retry.Enabled = manual.Enabled = true;
            status.Text = L("安装未完成。可以重试、手动安装或使用网页版。",
                "Setup did not complete. Retry, install manually or use the web editor.") +
                (code == -1 ? "" : " (0x" + code.ToString("X8") + ")");
        };
        buttons.Controls.AddRange(new Control[]{install,retry,web});
        pane.Controls.AddRange(new Control[]{heading,detail,status,buttons,manual});
        Controls.Add(pane);
        // Opening the prompt or pressing Enter must never install anything.
        ActiveControl = retry;
    }

    internal static int Install(string home) {
        string folder = Path.Combine(home,"Runtime",Guid.NewGuid().ToString("N"));
        string file = Path.Combine(folder,SetupName);
        Directory.CreateDirectory(folder);
        try {
            using (Stream src = typeof(RuntimeHelp).Assembly.GetManifestResourceStream(SetupName))
            using (var dst = new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                src.CopyTo(dst);
            using (var fs = File.Open(file,FileMode.Open,FileAccess.Read,FileShare.Read))
            using (var hash = SHA256.Create()) {
                if (BitConverter.ToString(hash.ComputeHash(fs)).Replace("-","") != SetupDigest)
                    throw new InvalidDataException();
                var start = new ProcessStartInfo(file) { WorkingDirectory=folder,UseShellExecute=false };
                using (var process = Process.Start(start)) {
                    process.WaitForExit();
                    return process.ExitCode;
                }
            }
        } finally {
            try { File.Delete(file); Directory.Delete(folder); } catch (IOException) {}
            catch (UnauthorizedAccessException) {}
        }
    }
}
