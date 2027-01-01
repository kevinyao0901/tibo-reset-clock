using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class TiboReset : Form {
    const string Host = "tibo-reset.example";
    readonly WebView2 web = new WebView2();
    readonly bool diagnostics;
    readonly Timer timeout = new Timer { Interval = 45000 };

    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new TiboReset(Array.IndexOf(args,"--diagnostics") >= 0));
    }

    TiboReset(bool check) {
        diagnostics = check;
        Text = "Tibo Reset";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(1240,880);
        MinimumSize = new Size(420,580);
        BackColor = Color.FromArgb(7,12,23);
        if(check) {
            Opacity = 0;
            ShowInTaskbar = false;
            timeout.Tick += delegate { Finish(2); };
            timeout.Start();
        }
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        Shown += Start;
    }

    void Finish(int code) {
        timeout.Stop();
        Environment.ExitCode = code;
        Close();
    }
    void OpenLink(string url) {
        Uri uri;
        if (!diagnostics && Uri.TryCreate(url,UriKind.Absolute,out uri) && uri.Scheme=="https" &&
            (uri.Host=="x.com" || uri.Host=="codex-reset.com" || uri.Host=="github.com" ||
             uri.Host=="science.nasa.gov" || uri.Host=="tibo-reset-atlas.zg96ftnbm5.chatgpt.site")) {
            try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute=true }); }
            catch { MessageBox.Show(this,"Could not open your browser."); }
        }
    }
    async void Start(object sender, EventArgs e) {
        try {
            string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"www");
            if(!File.Exists(Path.Combine(path,"index.html")))throw new FileNotFoundException("Extract the entire ZIP before starting Tibo Reset.");
            string profile=diagnostics ? Path.Combine(Path.GetTempPath(),"TiboCheck-"+Guid.NewGuid().ToString("N")) :
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TiboReset","WebView2");
            CoreWebView2Environment env=await CoreWebView2Environment.CreateAsync(null,profile);
            await web.EnsureCoreWebView2Async(env);
            var app=web.CoreWebView2;
            app.SetVirtualHostNameToFolderMapping(Host,path,CoreWebView2HostResourceAccessKind.Deny);
            app.Settings.AreHostObjectsAllowed=false;
            app.Settings.IsStatusBarEnabled=false;
            app.Settings.IsWebMessageEnabled=diagnostics;
            app.Settings.UserAgent+=" TiboReset/1.0 (+https://github.com/kevinyao0901/tibo-reset-clock)";
            app.PermissionRequested+=(s,p)=>{p.State=CoreWebView2PermissionState.Deny;};
            app.NewWindowRequested+=(s,n)=>{n.Handled=true;if(n.IsUserInitiated)OpenLink(n.Uri);};
            app.NavigationStarting+=(s,n)=>{
                if(n.Uri.StartsWith("https://"+Host+"/",StringComparison.Ordinal))return;
                n.Cancel=true;
                if(n.IsUserInitiated)OpenLink(n.Uri);
            };
            if(diagnostics) {
                app.WebMessageReceived+=(s,msg)=>{
                    string status=msg.TryGetWebMessageAsString();
                    if(status=="live")Finish(0);
                    else if(status=="offline")Finish(3);
                    else if(status=="error")Finish(4);
                };
            }
            app.Navigate("https://"+Host+"/index.html"+(diagnostics?"?check=1":""));
        } catch(Exception ex) {
            if(!diagnostics) MessageBox.Show(this,ex.Message+"\nCheck that the ZIP is fully extracted and Microsoft Edge WebView2 Runtime is installed.","Tibo Reset");
            Finish(1);
        }
    }
}
