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
    WindowsAlerts alerts;
    bool quitting;
    readonly Timer timeout = new Timer { Interval = 45000 };

    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        System.Net.ServicePointManager.SecurityProtocol=System.Net.SecurityProtocolType.Tls12;
        if(Array.IndexOf(args,"--diagnostics")>=0){Application.Run(new TiboReset(true));return;}
        bool first;
        using(var reopen=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,@"Local\TiboReset.Instance",out first)){
            if(!first){reopen.Set();return;}
            var window=new TiboReset(false);
            window.CreateControl();
            var listener=System.Threading.ThreadPool.RegisterWaitForSingleObject(reopen,(s,t)=>{
                if(window.IsHandleCreated&&!window.IsDisposed)window.BeginInvoke((Action)window.RestoreWindow);
            },null,-1,false);
            Application.Run(window);
            listener.Unregister(null);
        }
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
        Resize += delegate{
            if(alerts!=null&&Visible){
                alerts.InTray=WindowState==FormWindowState.Minimized;
                if(alerts.InTray)alerts.Poll();
            }
        };
    }

    void RestoreWindow(){
        if(alerts!=null)alerts.InTray=false;
        Show();web.Visible=true;
        if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
        Activate();
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        if(!quitting&&e.CloseReason==CloseReason.UserClosing&&alerts!=null&&alerts.Mode!=0){
            e.Cancel=true;
            web.Visible=false;Hide();alerts.InTray=true;alerts.Poll();
            return;
        }
        if(alerts!=null)alerts.Dispose();
        base.OnFormClosing(e);
    }
    void HandleAlertMessage(string cmd){
        string status="state";
        try{
            if(cmd=="state:zh"||cmd=="state:en")alerts.Language(cmd=="state:zh");
            else if(cmd=="test"){alerts.Test();status="test";}
            else if(cmd.StartsWith("feed:",StringComparison.Ordinal)){alerts.ProcessFeed(cmd.Substring(5));return;}
            else if(cmd.StartsWith("save:",StringComparison.Ordinal)&&cmd.Length==6&&cmd[5]>='0'&&cmd[5]<='3'){
                alerts.Configure(cmd[5]-'0');status="saved";
            }else return;
        }catch{status="failed";}
        web.CoreWebView2.PostWebMessageAsString(alerts.Mode+"|"+alerts.Last+"|"+status);
    }
    bool checking;
    async void CheckBackground(){
        if(checking)return;
        checking=true;
        try{
            alerts.Configure(3);
            Close();
            if(Visible||!alerts.InTray){Finish(5);return;}
            for(int n=0;n<100&&alerts.Last==0;n++)await System.Threading.Tasks.Task.Delay(250);
            if(alerts.Last==0){Finish(6);return;}
            RestoreWindow();
            if(!Visible||alerts.InTray){Finish(7);return;}
            alerts.Configure(0);
            Finish(alerts.Mode==0?0:8);
        }catch{Finish(9);}
    }
    void Finish(int code) {
        quitting=true;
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
            app.Settings.IsWebMessageEnabled=true;
            app.Settings.UserAgent+=" TiboReset/1.2 (+https://github.com/kevinyao0901/tibo-reset-clock)";
            app.PermissionRequested+=(s,p)=>{p.State=CoreWebView2PermissionState.Deny;};
            app.NewWindowRequested+=(s,n)=>{n.Handled=true;if(n.IsUserInitiated)OpenLink(n.Uri);};
            app.NavigationStarting+=(s,n)=>{
                if(n.Uri.StartsWith("https://"+Host+"/",StringComparison.Ordinal))return;
                n.Cancel=true;
                if(n.IsUserInitiated)OpenLink(n.Uri);
            };
            alerts=new WindowsAlerts(path,Icon,RestoreWindow,delegate{quitting=true;Close();},diagnostics?profile:null);
            app.WebMessageReceived+=(s,msg)=>{
                if(!msg.Source.StartsWith("https://"+Host+"/",StringComparison.Ordinal))return;
                string cmd=msg.TryGetWebMessageAsString();
                if(diagnostics&&cmd=="live"){BeginInvoke((Action)CheckBackground);return;}
                if(diagnostics&&cmd=="offline"){Finish(3);return;}
                if(diagnostics&&cmd=="error"){Finish(4);return;}
                HandleAlertMessage(cmd);
            };
            app.Navigate("https://"+Host+"/index.html"+(diagnostics?"?check=1":""));
        } catch(Exception ex) {
            if(!diagnostics) MessageBox.Show(this,ex.Message+"\nCheck that the ZIP is fully extracted and Microsoft Edge WebView2 Runtime is installed.","Tibo Reset");
            Finish(1);
        }
    }
}
