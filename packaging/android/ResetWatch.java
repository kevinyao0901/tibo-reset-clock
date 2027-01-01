package io.github.kevinyao0901.tiboreset;

import android.app.*;
import android.content.*;
import android.os.*;
import java.text.SimpleDateFormat;
import java.util.*;

// Explicitly enabled by the user. Show the freshness of the live watch even when
// the activity is gone. The network reader is shared with the backup job.
public final class ResetWatch extends Service {
    static final String CHANNEL="watch-status",STOP="watch.stop",WAKE="watch.check";
    static final int ID=408;
    static volatile boolean visible,failed;
    static volatile ResetWatch current;
    final Handler handler=new Handler(Looper.getMainLooper());
    boolean busy;
    PendingIntent wake;
    static void update(Context c){
        Intent i=new Intent(c,ResetWatch.class);
        if(ResetJob.mode(c)==0||!ResetJob.allowed(c)){c.stopService(i);return;}
        try{c.startForegroundService(i);failed=false;}
        catch(RuntimeException e){failed=true;}
    }
    static void refresh(){
        ResetWatch watch=current;
        if(watch!=null)watch.handler.post(()->{
            if(current==watch&&ResetJob.mode(watch)!=0)watch.showStatus();
        });
    }
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();
        NotificationChannel channel=new NotificationChannel(CHANNEL,"Tibo Reset · Live watch",NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null,null);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        wake=PendingIntent.getForegroundService(this,ID,new Intent(this,ResetWatch.class).setAction(WAKE),
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private Notification status(){
        SharedPreferences prefs=ResetJob.store(this);
        boolean zh=prefs.getBoolean("zh",false);
        long last=prefs.getLong("last",0);
        String title=zh?"正在监测 Codex 重置":"Watching for Codex resets";
        String text=last==0?(zh?"等待首次检查":"Waiting for first check"):
            (zh?"上次检查 ":"Last checked ")+new SimpleDateFormat("HH:mm z",Locale.getDefault()).format(new Date(last));
        if(last>0&&System.currentTimeMillis()-last>600000)title=zh?"重置监测有延迟":"Reset watch delayed";
        PendingIntent open=PendingIntent.getActivity(this,ID,new Intent(this,MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop=PendingIntent.getService(this,ID,new Intent(this,ResetWatch.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this,CHANNEL)
            .setSmallIcon(getResources().getIdentifier("notify","drawable",getPackageName()))
            .setContentTitle(title).setContentText(text).setContentIntent(open)
            .setWhen(last).setShowWhen(last>0).setUsesChronometer(last>0)
            .setOnlyAlertOnce(true).setOngoing(true).setCategory(Notification.CATEGORY_SERVICE)
            .addAction(new Notification.Action.Builder(null,zh?"关闭提醒":"Stop alerts",stop).build()).build();
    }
    private void showStatus(){getSystemService(NotificationManager.class).notify(ID,status());}
    // Use an inexact wakeup as a safety net for a sleeping CPU. No exact-alarm permission.
    private void arm(){
        try{
            getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,
                SystemClock.elapsedRealtime()+6*60000L,wake);
        }catch(RuntimeException ignored){/* The handler and the persisted job still run. */}
    }
    private final Runnable tick=new Runnable(){
        public void run(){
            if(current!=ResetWatch.this)return;
            if(ResetJob.mode(ResetWatch.this)==0||!ResetJob.allowed(ResetWatch.this)){stopSelf();return;}
            handler.postDelayed(this,AlertFeed.TICK);
            if(!visible&&!busy&&ResetJob.due(ResetWatch.this)){
                busy=true;
                ResetJob.worker.execute(()->{
                    if(current==ResetWatch.this&&!visible)ResetJob.poll(getApplicationContext());
                    handler.post(()->{
                        busy=false;
                        if(current==ResetWatch.this){showStatus();arm();}
                    });
                });
            }
        }
    };
    @Override public int onStartCommand(Intent i,int flags,int id){
        if(i!=null&&STOP.equals(i.getAction())){
            ResetJob.configure(this,0);stopSelf();return START_NOT_STICKY;
        }
        if(ResetJob.mode(this)==0||!ResetJob.allowed(this)){stopSelf();return START_NOT_STICKY;}
        try{startForeground(ID,status());}
        catch(RuntimeException e){failed=true;stopSelf();return START_NOT_STICKY;}
        current=this;failed=false;
        handler.removeCallbacks(tick);handler.post(tick);arm();
        return START_STICKY;
    }
    @Override public void onDestroy(){
        if(current==this)current=null;
        handler.removeCallbacksAndMessages(null);
        getSystemService(AlarmManager.class).cancel(wake);
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
