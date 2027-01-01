using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Row = System.Collections.Generic.Dictionary<string,object>;

internal sealed class AlertFeed {
    internal sealed class Event {
        public string Id,Original;
        public long Observed;
        public string Key {get {return (Observed>0?"c":Original!=null?"u":"a")+Id;}}
    }
    readonly Regex url,exclude,subject,timing,completed,ignore,hint;
    internal const int Tick=15000;
    internal static bool Due(long now,long last,long attempted,long retryAt){
        return now>=retryAt&&now-Math.Max(last,attempted)>=180000L;
    }
    const long History=48L*60*60*1000;
    static Regex Pattern(Row data,string name){
        return new Regex((string)data[name],RegexOptions.IgnoreCase|RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(150));
    }
    internal AlertFeed(string rules){
        Row r=new JavaScriptSerializer().Deserialize<Row>(rules);
        ignore=Pattern(r,"ignore");hint=Pattern(r,"hint");url=Pattern(r,"url");exclude=Pattern(r,"exclude");subject=Pattern(r,"subject");
        timing=Pattern(r,"timing");completed=Pattern(r,"completed");
    }
    static string Text(Row row,string name,string fallback=""){
        return row!=null&&row.ContainsKey(name)&&row[name] is string?(string)row[name]:fallback;
    }
    static bool Flag(Row row,string name){return row.ContainsKey(name)&&true.Equals(row[name]);}
    static long Time(string value){
        DateTimeOffset parsed;
        if(!Regex.IsMatch(value,@"^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$")||
            !DateTimeOffset.TryParse(value,CultureInfo.InvariantCulture,DateTimeStyles.None,out parsed))return 0;
        return parsed.ToUnixTimeMilliseconds();
    }
    string Id(Row row){
        Match m=url.Match(Text(row,"url"));
        return m.Success&&m.Groups[1].Value==Text(row,"id")?m.Groups[1].Value:null;
    }
    int Classify(string value,bool announced,bool original){
        string text=Regex.Replace(Regex.Replace(value,@"https?://\S+",""),@"\s+"," ");
        if(ignore.IsMatch(text)||(completed.IsMatch(text)&&!text.ToLowerInvariant().Contains("tomorrow")))return 0;
        if(!exclude.IsMatch(text)&&((announced&&!original)||(subject.IsMatch(text)&&timing.IsMatch(text))))return 1;
        return original&&!String.IsNullOrWhiteSpace(text)&&(announced||hint.IsMatch(text))?2:0;
    }

    internal List<Event> Scan(string raw,long now,long announcements,long confirmations,HashSet<string> seen){
        Row f=new JavaScriptSerializer().Deserialize<Row>(raw);
        long at=Time(Text(f,"fetched_at"));
        if(at<=0||at>now+60000||at<now-1800000||Flag(f,"stale")||
           (f.ContainsKey("profile")&&Text(f["profile"] as Row,"handle")!="thsottiaux"))
            throw new FormatException("Feed unavailable");
        var posts=new Dictionary<string,string>();
        var rows=new Dictionary<string,Row>();
        foreach(object item in (System.Collections.IEnumerable)f["tweets"]){
            Row row=item as Row;
            string id=Id(row);
            if(id!=null)posts[id]=Text(row,"text");
        }
        var originals=new HashSet<string>(posts.Keys);
        foreach(object item in (System.Collections.IEnumerable)f["events"]){
            Row row=item as Row;
            string id=Id(row);
            if(id==null)continue;
            rows[id]=row;
            if(!posts.ContainsKey(id))posts[id]=Text(row,"summary");
        }
        var alerts=new List<Event>();
        foreach(string id in posts.Keys){
            long number;
            if(!long.TryParse(id,out number))continue;
            long post=(number>>22)+1288834974657L;
            if(post>at+1000)continue;
            Row r;
            if(rows.TryGetValue(id,out r)&&(Text(r,"group")!="reset"||Text(r,"scope","global")!="global"||
                 Flag(r,"banked_grant")||Text(r,"source")=="archive"))continue;
            bool announced=Text(r,"announcement_state")=="announced";
            long observed=announced&&Text(r,"source")=="operator-observed"&&Text(r,"observation_result")=="reset_observed"
                ?Time(Text(r,"observed_at")):0;
            if(observed>0){
                if(observed<post||observed>at||observed>now||seen.Contains("c"+id))continue;
                seen.Add("a"+id);seen.Add("c"+id);
                if(seen.Add("t"+observed)&&confirmations>0&&observed>=confirmations&&observed>=now-History)
                    alerts.Add(new Event{Id=id,Observed=observed});
            }else if(announcements>0&&post>=announcements&&post>=now-History&&!seen.Contains("a"+id)){
                int kind=Classify(posts[id],announced,originals.Contains(id));
                if(kind>0){
                    seen.Add("a"+id);
                    alerts.Add(new Event{Id=id,Original=kind==2?posts[id]:null});
                }
            }
        }
        return alerts;
    }
}
