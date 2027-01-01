package io.github.kevinyao0901.tiboreset;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.Locale;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final String HOME="https://"+HOST+"/";
    private static final String FEED="https://codex-reset.com/api/feed";
    private WebView web;
    private byte[] document;
    private static final int SAVE=1;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        final FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xff070c17);
        web=new WebView(this);
        web.setBackgroundColor(0xff070c17);
        frame.addView(web);
        if(android.os.Build.VERSION.SDK_INT>=35){
            frame.setOnApplyWindowInsetsListener((view,window)->{
                android.graphics.Insets bars=window.getInsets(android.view.WindowInsets.Type.systemBars()|
                    android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
                view.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return window;
            });
        }
        setContentView(frame);
        WebSettings s=web.getSettings();
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUserAgentString(s.getUserAgentString()+" TiboReset/1.2 (+https://github.com/kevinyao0901/tibo-reset-clock)");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();
                if(u.toString().startsWith(HOME))return false;
                if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(android.content.ActivityNotFoundException e){notice("No browser available","找不到浏览器");}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                String url=request.getUrl().toString();
                if("GET".equals(request.getMethod())){
                    if(!request.isForMainFrame()&&FEED.equals(url))return null;
                    if(url.startsWith(HOME)){
                        String path=request.getUrl().getPath();
                        if("/".equals(path))path="/index.html";
                        if(path!=null&&path.matches("/(lib/)?[A-Za-z0-9_-]+\\.[A-Za-z0-9]+")){
                            try{
                                InputStream in=getAssets().open("www"+path);
                                String mime=type(path);
                                return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,200,"OK",
                                    Collections.singletonMap("Cache-Control","no-store"),in);
                            }catch(IOException ignored){}
                        }
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Export(),"TiboFiles");
        web.addJavascriptInterface(new Alerts(),"TiboAlerts");
        web.loadUrl(HOME+"index.html"+("tibo.POSTS".equals(getIntent().getAction())?"#timeline":""));
    }
    private int pendingAlerts;
    private void alertState(String result){
        if(web==null||web.getUrl()==null||!web.getUrl().startsWith(HOME))return;
        int flags=ResetJob.mode(this);
        long last=ResetJob.store(this).getLong("last",0);
        if("blocked".equals(result))ResetJob.store(this).edit().putBoolean("denied",true).apply();
        if("saved".equals(result)||ResetJob.allowed(this))ResetJob.store(this).edit().remove("denied").apply();
        if((flags!=0||ResetJob.store(this).getBoolean("denied",false))&&!ResetJob.allowed(this))result="blocked";
        if(flags!=0&&"state".equals(result)&&ResetWatch.current==null&&ResetWatch.failed)result="fallback";
        web.evaluateJavascript("window.tiboAlertState?.("+flags+","+last+",'"+result+"')",null);
    }
    private void configureAlerts(int flags){
        try{
            if(!ResetJob.configure(this,flags)){alertState("blocked");return;}
            ResetWatch.update(this);
            alertState("saved");
        }
        catch(Exception e){alertState("failed");}
    }
    public final class Alerts {
        @JavascriptInterface public void message(String value){
            if(value==null||value.length()>2000010)return;
            if(value.startsWith("feed:")){
                ResetJob.foreground(getApplicationContext(),value.substring(5));return;
            }
            runOnUiThread(()->{
                if(web==null||web.getUrl()==null||!web.getUrl().startsWith(HOME))return;
                if(value.equals("state:en")||value.equals("state:zh")){
                    ResetJob.store(MainActivity.this).edit().putBoolean("zh",value.endsWith("zh")).apply();
                    alertState("state");
                }else if(value.equals("test")&&ResetJob.mode(MainActivity.this)>0){
                    if(ResetJob.allowed(MainActivity.this)){
                        ResetJob.notifyUser(MainActivity.this,null);alertState("test");
                    }else alertState("blocked");
                }else if(value.equals("settings")){
                    try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}
                    catch(Exception e){alertState("failed");}
                }else if(value.matches("save:[0-3]")){
                    int flags=value.charAt(5)-'0';
                    if(flags>0&&android.os.Build.VERSION.SDK_INT>=33&&
                        checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
                        pendingAlerts=flags;
                        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},7);
                    }else configureAlerts(flags);
                }
            });
        }
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code!=7)return;
        if(results.length>0&&results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED&&pendingAlerts>0)
            configureAlerts(pendingAlerts);
        else alertState("blocked");
        pendingAlerts=0;
    }
    @Override protected void onResume(){
        super.onResume();
        ResetWatch.visible=true;
        if(ResetJob.mode(this)!=0){
            try{ResetJob.schedule(this);ResetWatch.update(this);}catch(Exception ignored){}
        }
        alertState("state");
    }
    @Override protected void onPause(){
        ResetWatch.visible=false;
        super.onPause();
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if("tibo.POSTS".equals(intent.getAction()))web.evaluateJavascript("document.querySelector('dialog[open]')?.close();location.hash='timeline';document.getElementById('timeline')?.scrollIntoView()",null);
    }
    private static String type(String name){
        switch(name.substring(name.lastIndexOf('.')+1)){
            case "html":return "text/html";
            case "js":return "text/javascript";
            case "css":return "text/css";
            case "json":return "application/json";
            case "jpg":return "image/jpeg";
            case "png":return "image/png";
            case "svg":return "image/svg+xml";
            case "woff2":return "font/woff2";
            default:return "application/octet-stream";
        }
    }
    private void notice(String en,String zh){
        Toast.makeText(this,"zh".equals(Locale.getDefault().getLanguage())?zh:en,Toast.LENGTH_SHORT).show();
    }
    // Only bundled documents may run scripts. The system picker confirms each export.
    public final class Export {
        @JavascriptInterface public void save(final String name,final String encoded){
            if(name==null||encoded==null||encoded.length()>9000000||!name.matches("[Tt]ibo-[a-z0-9-]{1,55}\\.(png|ics|csv)"))return;
            final byte[] bytes;
            try{bytes=Base64.decode(encoded,Base64.NO_WRAP);}catch(IllegalArgumentException e){return;}
            runOnUiThread(()->{
                if(isFinishing()||web==null||web.getUrl()==null||!web.getUrl().startsWith(HOME)||document!=null)return;
                String mime=name.endsWith(".png")?"image/png":name.endsWith(".ics")?"text/calendar":"text/csv";
                document=bytes;
                try{
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name),SAVE);
                }catch(android.content.ActivityNotFoundException e){document=null;notice("No file picker available","找不到文件选择器");}
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=SAVE)return;
        final byte[] bytes=document;
        document=null;
        if(result!=RESULT_OK||data==null||data.getData()==null||bytes==null)return;
        final Uri file=data.getData();
        new Thread(()->{
            try(OutputStream out=getContentResolver().openOutputStream(file)){
                if(out==null)throw new IOException();
                out.write(bytes);
            }catch(Exception e){runOnUiThread(()->notice("Could not save file","无法保存文件"));}
        }).start();
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(d){d.close();return true;}const s=document.querySelector('#map.touring #endTour,#map.full:not(.touring) #expand,#map.replaying:not(.full) #exitReplay');if(s){s.click();return true;}return false;})()",value->{
            if(!"true".equals(value)){if(web.canGoBack())web.goBack();else finish();}
        });
    }
    @Override protected void onDestroy(){
        web.removeJavascriptInterface("TiboAlerts");web.removeJavascriptInterface("TiboFiles");web.destroy();web=null;super.onDestroy();
    }
}
