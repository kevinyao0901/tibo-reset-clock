package io.github.kevinyao0901.tiboreset;

import org.json.*;
import java.nio.file.*;
import java.util.*;

public class Check {
    public static void main(String[] args)throws Exception{
        AlertFeed parser=new AlertFeed(Files.readString(Path.of(args[0])));
        int count=0;
        for(String line:Files.readAllLines(Path.of(args[1]))){
            JSONObject c=new JSONObject(line);
            Set<String> seen=new HashSet<>();
            for(Object s:c.getJSONArray("seen"))seen.add((String)s);
            String value="";
            try{
                for(AlertFeed.Event event:parser.scan(c.getString("data"),c.getLong("now"),c.getLong("ann"),c.getLong("obs"),seen))
                    value+=event.key();
            }catch(JSONException e){value="reject";}
            if(!value.equals(c.getString("expected")))throw new Exception(c.getString("name")+": "+value);
            count++;
        }
        System.out.println("Android alert engine passed "+count+" cases");
    }
}
