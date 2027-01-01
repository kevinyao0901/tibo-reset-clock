package io.github.kevinyao0901.tiboreset;

import org.json.*;
import java.time.Instant;
import java.util.*;
import java.util.regex.*;

final class AlertFeed {
    static final long HISTORY=48L*60*60*1000;
    static final class Event {
        final String id;
        final long post,observed;
        Event(String id,long post,long observed){this.id=id;this.post=post;this.observed=observed;}
        String key(){return (observed>0?"c":"a")+id;}
    }
    private final Pattern url,exclude,subject,timing,completed;
    private static Pattern regex(JSONObject rules,String key)throws JSONException{
        return Pattern.compile(rules.getString(key),Pattern.CASE_INSENSITIVE);
    }
    AlertFeed(String rules)throws JSONException {
        JSONObject r=new JSONObject(rules);
        url=regex(r,"url");exclude=regex(r,"exclude");subject=regex(r,"subject");
        timing=regex(r,"timing");completed=regex(r,"completed");
    }
    private static long time(String value){
        try{return Instant.parse(value).toEpochMilli();}catch(Exception e){return 0;}
    }
    private String id(JSONObject row){
        if(row==null)return null;
        Matcher m=url.matcher(row.optString("url"));
        return m.matches()&&m.group(1).equals(row.optString("id"))?m.group(1):null;
    }
    private boolean matches(String value){
        String text=value.replaceAll("https?://\\S+","").replaceAll("\\s+"," ");
        return !exclude.matcher(text).find()&&subject.matcher(text).find()&&timing.matcher(text).find()&&
            (!completed.matcher(text).find()||text.toLowerCase(Locale.ROOT).contains("tomorrow"));
    }
    List<Event> scan(String raw,long now,long announcements,long confirmations,Set<String> seen)throws JSONException {
        JSONObject f=new JSONObject(raw);
        long at=time(f.optString("fetched_at"));
        if(at<=0||at>now+60000||at<now-1800000||f.optBoolean("stale")||
            (f.has("profile")&&!"thsottiaux".equals(f.getJSONObject("profile").optString("handle"))))
            throw new JSONException("Feed unavailable");
        JSONArray tweets=f.getJSONArray("tweets"),events=f.getJSONArray("events");
        Map<String,String> posts=new LinkedHashMap<>();
        Map<String,JSONObject> rows=new HashMap<>();
        for(int i=0;i<tweets.length();i++){
            JSONObject t=tweets.optJSONObject(i);String id=id(t);
            if(id!=null)posts.put(id,t.optString("text",""));
        }
        for(int i=0;i<events.length();i++){
            JSONObject r=events.optJSONObject(i);String id=id(r);
            if(id==null)continue;
            rows.put(id,r);
            if(!posts.containsKey(id))posts.put(id,r.optString("summary",""));
        }
        List<Event> out=new ArrayList<>();
        for(String id:posts.keySet()){
            long post;
            try{post=(Long.parseLong(id)>>>22)+1288834974657L;}catch(NumberFormatException e){continue;}
            if(post>at+1000)continue;
            JSONObject r=rows.get(id);
            if(r!=null&&(!"reset".equals(r.optString("group"))||!"global".equals(r.optString("scope","global"))||
                r.optBoolean("banked_grant")||"archive".equals(r.optString("source"))))continue;
            boolean announced=r!=null&&"announced".equals(r.optString("announcement_state"));
            long observed=announced&&"operator-observed".equals(r.optString("source"))&&
                "reset_observed".equals(r.optString("observation_result"))?time(r.optString("observed_at")):0;
            if(observed>0){
                if(observed<post||observed>at||observed>now||seen.contains("c"+id))continue;
                seen.add("a"+id);seen.add("c"+id);
                if(seen.add("t"+observed)&&confirmations>0&&observed>=confirmations&&observed>=now-HISTORY)
                    out.add(new Event(id,post,observed));
            }else if(announcements>0&&post>=announcements&&post>=now-HISTORY&&
                     (announced||matches(posts.get(id)))&&seen.add("a"+id)){
                out.add(new Event(id,post,0));
            }
        }
        return out;
    }
}
