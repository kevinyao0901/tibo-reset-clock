package io.github.kevinyao0901.tiboreset;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.*;

public final class ResetJob extends JobService {
    static final int JOB=407;
    static final String CHANNEL="global-resets";
    static final ExecutorService worker=Executors.newSingleThreadExecutor();
    static SharedPreferences store(Context c){return c.getSharedPreferences("reset-alerts",MODE_PRIVATE);}
    static int mode(Context c){
        SharedPreferences p=store(c);
        return (p.getLong("ann",0)>0?1:0)|(p.getLong("obs",0)>0?2:0);
    }
    static boolean allowed(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=n.getNotificationChannel(CHANNEL);
        return n.areNotificationsEnabled()&&(channel==null||channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    static boolean schedule(Context c){
        JobScheduler service=c.getSystemService(JobScheduler.class);
        if(service.getPendingJob(JOB)!=null)return true;
        JobInfo job=new JobInfo.Builder(JOB,new ComponentName(c,ResetJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
            .setPeriodic(15*60*1000L).build();
        return service.schedule(job)==JobScheduler.RESULT_SUCCESS;
    }
    static synchronized boolean configure(Context c,int flags){
        SharedPreferences p=store(c);
        long now=System.currentTimeMillis();
        if(flags!=0){
            c.getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL,"Tibo Reset",NotificationManager.IMPORTANCE_DEFAULT));
            if(!allowed(c)||!schedule(c))return false;
        }else c.getSystemService(JobScheduler.class).cancel(JOB);
        long a=p.getLong("ann",0),o=p.getLong("obs",0);
        p.edit().putLong("ann",(flags&1)==0?0:a==0?now:a)
            .putLong("obs",(flags&2)==0?0:o==0?now:o).apply();
        return true;
    }
    static void notifyUser(Context c,AlertFeed.Event event){
        boolean zh=store(c).getBoolean("zh",false);
        String title,body;
        if(event==null){
            title=zh?"测试提醒":"Test notification";
            body=zh?"Tibo Reset 提醒已开启。":"Tibo Reset alerts are on.";
        }else if(event.observed>0){
            title=zh?"已观测到 Codex 重置":"Codex reset observed";
            String time=new SimpleDateFormat("MMM d HH:mm z",zh?Locale.CHINESE:Locale.ENGLISH).format(new Date(event.observed));
            body=time+(zh?" · 各账户到账时间可能不同。":" · Timing can vary by account.");
        }else{
            title=zh?"Tibo 预告了 Codex 重置":"Tibo announced a Codex reset";
            body=zh?"打开查看最新预告及当地时间。":"Open for the latest details and local timing.";
        }
        Intent open=new Intent(c,MainActivity.class).setAction("tibo.POSTS")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap=PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(c,CHANNEL)
            .setSmallIcon(c.getResources().getIdentifier("notify","drawable",c.getPackageName()))
            .setColor(0xff368eff).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setSubText(event==null?"Tibo Reset":"codex-reset.com")
            .setAutoCancel(true).setContentIntent(tap).build();
        c.getSystemService(NotificationManager.class).notify(event==null?"test":event.key(),1,n);
    }
    private static String read(InputStream source)throws IOException {
        try(InputStream in=source;ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
            byte[] b=new byte[8192];int length;
            while((length=in.read(b))!=-1){
                if(bytes.size()+length>2000000)throw new IOException("Too large");
                bytes.write(b,0,length);
            }
            return bytes.toString(StandardCharsets.UTF_8.name());
        }
    }
    static synchronized void process(Context c,String raw)throws Exception {
        if(mode(c)==0||!allowed(c))return;
        SharedPreferences p=store(c);
        Set<String> seen=new HashSet<>(p.getStringSet("seen",Collections.emptySet()));
        AlertFeed feed=new AlertFeed(read(c.getAssets().open("www/alert-rules.json")));
        long now=System.currentTimeMillis();
        for(AlertFeed.Event event:feed.scan(raw,now,p.getLong("ann",0),p.getLong("obs",0),seen))
            notifyUser(c,event);
        p.edit().putLong("last",now).putStringSet("seen",seen).commit();
    }
    static void foreground(Context c,String raw){
        if(raw==null||raw.length()>2000000||mode(c)==0)return;
        worker.execute(()->{try{process(c,raw);}catch(Exception ignored){}});
    }
    private volatile JobParameters running;
    @Override public boolean onStartJob(JobParameters job){
        if(mode(this)==0||!allowed(this)||System.currentTimeMillis()-store(this).getLong("last",0)<240000)return false;
        running=job;
        worker.execute(()->{
            boolean retry=false;
            HttpURLConnection http=null;
            try{
                http=(HttpURLConnection)new URL("https://codex-reset.com/api/feed").openConnection();
                http.setInstanceFollowRedirects(false);
                http.setConnectTimeout(10000);http.setReadTimeout(15000);http.setUseCaches(false);
                http.setRequestProperty("User-Agent","TiboReset/1.1 (+https://github.com/kevinyao0901/tibo-reset-clock)");
                if(http.getResponseCode()!=200)throw new IOException();
                String raw=read(http.getInputStream());
                if(running==job)process(this,raw);
            }catch(Exception e){retry=true;}
            finally{if(http!=null)http.disconnect();}
            boolean reschedule=retry;
            new Handler(Looper.getMainLooper()).post(()->{
                if(running==job){running=null;jobFinished(job,reschedule);}
            });
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){
        if(running==job)running=null;
        return mode(this)!=0;
    }
}
