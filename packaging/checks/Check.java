package io.github.kevinyao0901.tiboreset;

import org.json.*;
import java.nio.file.*;
import java.util.*;

public class Check {
    public static void main(String[] args)throws Exception{
        AlertFeed parser=new AlertFeed(Files.readString(Path.of(args[0])));
        int count=0;
        Map<String,Set<String>> sessions=new HashMap<>();
        for(String line:Files.readAllLines(Path.of(args[1]))){
            JSONObject c=new JSONObject(line);
            Set<String> seen=c.has("series")?sessions.computeIfAbsent(c.getString("series"),k->new HashSet<>()):new HashSet<>();
            for(Object s:c.getJSONArray("seen"))seen.add((String)s);
            String value="";
            try{
                for(AlertFeed.Event event:parser.scan(c.getString("data"),c.getLong("now"),c.getLong("ann"),c.getLong("obs"),seen))
                {
                    value+=event.key();
                    if(event.original!=null&&!event.original.equals(new JSONObject(c.getString("data")).getJSONArray("tweets").getJSONObject(0).getString("text")))
                        throw new Exception("Original text changed");
                }
            }catch(JSONException e){value="reject";}
            if(!value.equals(c.getString("expected")))throw new Exception(c.getString("name")+": "+value);
            count++;
        }
        // Sweep a full poll cycle. Model 1s requests, a running device and
        // a mirror that publishes the post immediately or up to 6 minutes late.
        long worst=0;
        for(int offset=0;offset<195000;offset+=1000){
            for(int lag=0;lag<=360000;lag+=60000){
                long last=1000,attempted=0,alert=0;
                for(long now=AlertFeed.TICK;now<=offset+600000;now+=AlertFeed.TICK){
                    if(!AlertFeed.due(now,last,attempted,0))continue;
                    if(now-last<180000)throw new Exception("Polled too soon");
                    attempted=now;last=now+1000;
                    if(now>=offset+lag){alert=last;break;}
                }
                if(alert==0||alert-offset>600000)throw new Exception("Missed 10-minute target");
                worst=Math.max(worst,alert-offset);
            }
        }
        if(AlertFeed.due(200000,0,0,230000)||AlertFeed.due(300000,0,200000,0))
            throw new Exception("Ignored backoff");
        System.out.println("Android simulated check latency up to "+worst+" ms");
        System.out.println("Android alert engine passed "+count+" cases");
    }
}
