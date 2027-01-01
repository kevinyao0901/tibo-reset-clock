using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Web.Script.Serialization;

public class Check {
    public class Case {
        public string name,data,expected;
        public long now,ann,obs;
        public string[] seen;
    }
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
        foreach(string s in File.ReadAllLines(args[1])){
            var c=new JavaScriptSerializer().Deserialize<Case>(s);
            string actual="";
            try{
                foreach(var e in feed.Scan(c.data,c.now,c.ann,c.obs,new HashSet<string>(c.seen)))actual+=e.Key;
            }catch(FormatException){actual="reject";}
            if(actual!=c.expected)throw new Exception(c.name+" got "+actual);
            n++;
        }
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
