using System;
using System.IO;
using System.Net;
using System.Diagnostics;
using System.Globalization;
using System.Drawing;
using System.Text;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed class WindowsAlerts : IDisposable {
    public sealed class State {
        public long Ann,Obs,Last;
        public bool Zh;
        public string[] Seen=new string[0];
    }
    readonly string directory,path;
    readonly AlertFeed feed;
    readonly Timer clock=new Timer {Interval=AlertFeed.Tick};
    // NotifyIcon exposes one click target. Space out a batch of posts so a
    // later item cannot replace the visible excerpt and its destination.
    readonly Queue<Action> notices=new Queue<Action>();
    readonly Timer nextNotice=new Timer {Interval=12000};
    string originalUrl;
    long retryAt;
    readonly NotifyIcon tray;
    readonly Action open,exit;
    readonly ToolStripItem show,quit;
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    State state=new State();
    bool busy,disposed;
    long attempted;
    readonly bool diagnostic;
    internal bool InTray {get;set;}
    internal int Mode { get{return (state.Ann>0?1:0)|(state.Obs>0?2:0);} }
    internal long Last {get{return state.Last;}}
    static long Now(){return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();}
    internal WindowsAlerts(string www,Icon icon,Action restore,Action stop,string testPath) {
        diagnostic=testPath!=null;
        directory=testPath??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"TiboReset");
        path=Path.Combine(directory,"alerts.json");
        feed=new AlertFeed(File.ReadAllText(Path.Combine(www,"alert-rules.json")));
        open=restore;exit=stop;
        try{if(File.Exists(path))state=json.Deserialize<State>(File.ReadAllText(path))??new State();}catch{}
        var menu=new ContextMenuStrip();
        show=menu.Items.Add("Open",null,delegate{open();});
        quit=menu.Items.Add("Quit",null,delegate{exit();});
        tray=new NotifyIcon{Text="Tibo Reset",Icon=icon,ContextMenuStrip=menu};
        tray.DoubleClick+=delegate{open();};
        tray.BalloonTipClicked+=delegate{
            if(originalUrl!=null){
                try{Process.Start(new ProcessStartInfo(originalUrl){UseShellExecute=true});return;}catch{}
            }
            open();
        };
        nextNotice.Tick+=delegate{
            if(notices.Count==0)nextNotice.Stop();
            else notices.Dequeue()();
        };
        clock.Tick+=delegate{Poll();};
        Update();
        if(Mode!=0)Poll();
    }
    void Update(){
        show.Text=state.Zh?"打开 Tibo Reset":"Open Tibo Reset";
        quit.Text=state.Zh?"退出并停止检查":"Quit and stop checks";
        tray.Visible=!diagnostic&&Mode!=0;
        clock.Enabled=Mode!=0;
        if(Mode==0){notices.Clear();nextNotice.Stop();originalUrl=null;}
    }
    void Save(State next){
        Directory.CreateDirectory(directory);
        string temp=path+".tmp";
        File.WriteAllText(temp,json.Serialize(next));
        if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
        state=next;
    }
    internal void Language(bool zh){
        if(state.Zh==zh)return;
        state.Zh=zh;
        if(Mode!=0)Save(state);
        Update();
    }
    internal void Configure(int mode){
        long now=Now();
        Save(new State{Ann=(mode&1)==0?0:state.Ann>0?state.Ann:now,
            Obs=(mode&2)==0?0:state.Obs>0?state.Obs:now,Zh=state.Zh,Last=state.Last,Seen=state.Seen});
        Update();
        if(mode!=0)Poll();
    }
    void Notify(string title,string text,string url=null){
        if(diagnostic||disposed||Mode==0)return;
        Action showNotice=delegate{
            originalUrl=url;
            tray.ShowBalloonTip(9000,title,text,ToolTipIcon.Info);
        };
        if(nextNotice.Enabled)notices.Enqueue(showNotice);
        else{showNotice();nextNotice.Start();}
    }
    internal void Test(){
        Notify(state.Zh?"测试提醒":"Test notification",state.Zh?"Tibo Reset 提醒已开启。":"Tibo Reset alerts are on.");
    }
    internal void ProcessFeed(string raw){
        if(disposed||Mode==0||raw.Length>2000000)return;
        long now=Now();
        var seen=new HashSet<string>(state.Seen);
        var updates=feed.Scan(raw,now,state.Ann,state.Obs,seen);
        bool zh=state.Zh;
        foreach(var alert in updates){
            if(alert.Observed>0){
                var observed=DateTimeOffset.FromUnixTimeMilliseconds(alert.Observed).ToLocalTime();
                Notify(zh?"已观测到 Codex 重置":"Codex reset observed",observed.ToString("yyyy-MM-dd HH:mm zzz")+
                    (zh?" · 各账户到账时间可能不同。":" · Timing can vary by account.")+"\nData: codex-reset.com");
            }else if(alert.Original!=null){
                string excerpt=alert.Original;
                if(excerpt.Length>235){
                    int n=char.IsHighSurrogate(excerpt[234])?234:235;
                    excerpt=excerpt.Substring(0,n)+"…";
                }
                Notify(zh?"可能与重置有关 · Tibo 原帖":"Possible reset · Tibo on X",excerpt,
                    "https://x.com/thsottiaux/status/"+alert.Id);
            }else Notify(zh?"Tibo 预告了 Codex 重置":"Tibo announced a Codex reset",
                (zh?"打开查看最新预告及当地时间。":"Open for the latest details and local timing.")+"\nData: codex-reset.com");
        }
        Save(new State{Ann=state.Ann,Obs=state.Obs,Last=now,Seen=new List<string>(seen).ToArray(),Zh=zh});
    }
    internal static string Download(){
        var req=(HttpWebRequest)WebRequest.Create("https://codex-reset.com/api/feed");
        req.AllowAutoRedirect=false;
        req.UserAgent="TiboReset/1.2 (+https://github.com/kevinyao0901/tibo-reset-clock)";
        req.Timeout=15000;req.ReadWriteTimeout=15000;
        using(var res=(HttpWebResponse)req.GetResponse()){
            if(res.StatusCode!=HttpStatusCode.OK||res.ContentLength>2000000)throw new IOException();
            using(var stream=res.GetResponseStream())
            using(var bytes=new MemoryStream()){
                var buffer=new byte[8192];
                int n;
                while((n=stream.Read(buffer,0,buffer.Length))>0){
                    if(bytes.Length+n>2000000)throw new IOException();
                    bytes.Write(buffer,0,n);
                }
                return Encoding.UTF8.GetString(bytes.ToArray());
            }
        }
    }
    internal async void Poll(){
        long now=Now();
        if(!InTray||disposed||busy||Mode==0||!AlertFeed.Due(now,state.Last,attempted,retryAt))return;
        attempted=now;busy=true;
        try{
            var raw=await Task.Run(()=>Download());
            if(!disposed&&Mode!=0)ProcessFeed(raw);
        }catch(WebException e){
            using(var response=e.Response){
                string wait=response==null?null:response.Headers["Retry-After"];
                int seconds;DateTimeOffset until;
                if(int.TryParse(wait,out seconds)&&seconds>0)retryAt=Now()+1000L*seconds;
                else if(DateTimeOffset.TryParse(wait,CultureInfo.InvariantCulture,DateTimeStyles.AssumeUniversal,out until))
                    retryAt=until.ToUnixTimeMilliseconds();
            }
        }catch(Exception){/* Keep the last good snapshot and try again on the next cycle. */}
        finally{busy=false;}
    }
    public void Dispose(){
        disposed=true;
        nextNotice.Dispose();notices.Clear();
        clock.Dispose();tray.Visible=false;tray.ContextMenuStrip.Dispose();tray.Dispose();
    }
}
