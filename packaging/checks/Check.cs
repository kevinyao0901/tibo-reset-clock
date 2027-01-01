using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Web.Script.Serialization;

public class Check {
    public class Case {
        public string name,data,expected,series;
        public long now,ann,obs;
        public string[] seen;
    }
    public class Snapshot { public Dictionary<string,object>[] tweets; }
    public static int Main(string[] args){
        try { Run(args);return 0; }
        catch(Exception e){
            Console.WriteLine(e.GetType().Name+" "+e.Message);
            if(e.InnerException!=null)Console.WriteLine(e.InnerException.Message);
            return 1;
        }
    }
    static void Run(string[] args){
        var feed=new AlertFeed(File.ReadAllText(args[0]));
        int n=0;
        var sessions=new Dictionary<string,HashSet<string>>();
        foreach(string s in File.ReadAllLines(args[1])){
            var c=new JavaScriptSerializer().Deserialize<Case>(s);
            string actual="";
            try{
                HashSet<string> seen=new HashSet<string>(c.seen);
                if(c.series!=null){
                    if(!sessions.ContainsKey(c.series))sessions[c.series]=seen;
                    seen=sessions[c.series];
                }
                foreach(var e in feed.Scan(c.data,c.now,c.ann,c.obs,seen)){
                    actual+=e.Key;
                    if(e.Original!=null){
                        var data=new JavaScriptSerializer().Deserialize<Snapshot>(c.data).tweets;
                        if(e.Original!=(string)data[0]["text"])throw new Exception("Original text changed");
                    }
                }
            }catch(FormatException){actual="reject";}
            if(actual!=c.expected)throw new Exception(c.name+" got "+actual);
            n++;
        }
        // Sweep a full poll cycle. Model 1s requests, a running device and
        // a mirror that publishes the post immediately or up to 6 minutes late.
        long worst=0;
        for(int offset=0;offset<195000;offset+=1000){
            for(int lag=0;lag<=360000;lag+=60000){
                long last=1000,attempted=0,alert=0;
                for(long now=AlertFeed.Tick;now<=offset+600000;now+=AlertFeed.Tick){
                    if(!AlertFeed.Due(now,last,attempted,0))continue;
                    if(now-last<180000)throw new Exception("Polled too soon");
                    attempted=now;last=now+1000;
                    if(now>=offset+lag){alert=last;break;}
                }
                if(alert==0||alert-offset>600000)throw new Exception("Missed 10-minute target");
                worst=Math.Max(worst,alert-offset);
            }
        }
        if(AlertFeed.Due(200000,0,0,230000)||AlertFeed.Due(300000,0,200000,0))
            throw new Exception("Ignored backoff");
        Console.WriteLine("Windows simulated check latency up to "+worst+" ms");
        Console.WriteLine("Windows alert engine passed "+n+" cases");
        if(args.Length>2&&args[2]=="--live"){
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            long now=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            var events=feed.Scan(WindowsAlerts.Download(),now,now,now,new HashSet<string>());
            if(events.Count!=0)throw new Exception("Unexpected alert on opt-in");
            Console.WriteLine("Native Windows background reader loaded the live mirror without retrospective alerts.");
        }
    }
}
