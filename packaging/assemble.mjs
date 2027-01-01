import {execFileSync} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync,mkdtempSync,readdirSync,copyFileSync as copy,cpSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {events,archive,dataset} from '../scripts/dataset.mjs';

const home=dirname(fileURLToPath(import.meta.url));
const root=resolve(home,'..');
const folder=p=>{mkdirSync(p,{recursive:true});return p};
export function bundle(out){
  folder(join(out,'lib'));
  // The same bytes run in both WebViews. .js avoids platform-specific MIME mappings for .mjs.
  const files=['app.js','apple-touch-icon.png','cities.json','comparison.css','comparison.js','data.js',
    'date-window.js','earth-day.jpg','earth-night.jpg','globe.js','history.js','icon-192.png','icon.svg','index.html',
    'insights.css','insights.js','Inter-LICENSE.txt','inter.woff2','land.json','language.css','language.js','map.js',
    'performance.css','performance.js','planet.js','postcard.css','postcard.js','reset.js','style.css','sun.js','tibo.png','ui.js'];
  const libraries=['signals','parse','performance','weekly','mirror'].map(id=>'lib/'+id+'.mjs');
  for(const name of [...files,...libraries]){
    const dest=join(out,name.replace(/\.mjs$/,'.js'));
    const src=join(root,name.startsWith('lib/')?name:'public/'+name);
    if(name==='index.html'){
      let html=read(src,'utf8').replace('<html lang="en">','<html lang="en" data-runtime="local">')
        .replace('<head>',`<head>
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'self' blob: https://codex-reset.com/api/feed; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-src 'none'">
  <meta name="referrer" content="no-referrer">
  <link rel="stylesheet" href="/device.css">
  <script defer src="/device.js"></script>`)
        .replace(/ *<link rel="manifest".*?>/,'')
        .replace('href="/share.html"','href="https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/share.html" target="_blank" rel="noreferrer"');
      assert(html.includes('data-runtime="local"'));write(dest,html);
    }else if(name.endsWith('js')){
      write(dest,read(src,'utf8').replace(/(from\s+['"]\.[^'"]+)\.mjs(['"])/g,'$1.js$2'));
    }else copy(src,dest);
  }
  for(const file of ['device.css','device.js','alert-rules.json'])copy(join(home,file),join(out,file));
  write(join(out,'seed.json'),JSON.stringify({archive,source:'https://codex-reset.com/',fetchedAt:'2026-12-30T04:12:12.000Z',events}));
  write(join(out,'replay.json'),JSON.stringify(dataset));
}

function build(){
  const workspace=folder(join(root,'.packaging'));
  const scratch=mkdtempSync(join(workspace,'build-'));
  const dist=folder(join(root,'release'));
  const web=join(scratch,'assets','www');
  const android=join(home,'android'),win=join(home,'windows');
  const wv=join(workspace,'wv'),net=join(wv,'lib','net462');
  const java=join(process.env.JAVA_HOME,'bin');
  const tools=process.env.ANDROID_BUILD_TOOLS,platform=process.env.ANDROID_JAR;
  const run=(bin,args,cwd=scratch)=>execFileSync(bin,args,{cwd,windowsHide:true,stdio:'inherit'});
  const apk='Tibo-Reset-1.2.0-Android.apk',zip='Tibo-Reset-1.2.0-Windows-x64.zip';
  bundle(web);
  console.log('Work directory',scratch);
  const icon=read(join(web,'icon-192.png'));
  const ico=Buffer.alloc(22);
  ico.writeUInt16LE(1,2);ico.writeUInt16LE(1,4);
  ico[6]=192;ico[7]=192;
  ico.writeUInt16LE(1,10);ico.writeUInt16LE(32,12);ico.writeUInt32LE(icon.length,14);ico.writeUInt32LE(22,18);
  write(join(scratch,'app.ico'),Buffer.concat([ico,icon]));
  const app=folder(join(scratch,'Tibo Reset'));
  cpSync(web,join(app,'www'),{recursive:true});
  const dlls=['Microsoft.Web.WebView2.WinForms.dll','Microsoft.Web.WebView2.Core.dll'];
  for(const file of dlls)copy(join(net,file),join(app,file));
  copy(join(wv,'runtimes','win-x64','native','WebView2Loader.dll'),join(app,'WebView2Loader.dll'));
  copy(join(wv,'LICENSE.txt'),join(app,'WebView2-LICENSE.txt'));
  copy(join(win,'Read me.txt'),join(app,'Read me.txt'));
  run(join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),[
    '/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:app.ico',
    '/win32manifest:'+join(win,'app.manifest'),'/out:'+join(app,'Tibo Reset.exe'),
    '/reference:System.Web.Extensions.dll',...dlls.map(d=>'/reference:'+join(net,d)),join(win,'TiboReset.cs'),join(win,'WindowsAlerts.cs'),join(win,'AlertFeed.cs')]);
  run('tar.exe',['-a','-cf',zip,'Tibo Reset']);
  const classes=folder(join(scratch,'classes')),dex=folder(join(scratch,'dex'));
  folder(join(scratch,'res','drawable-nodpi'));
  copy(join(web,'icon-192.png'),join(scratch,'res','drawable-nodpi','icon.png'));
  folder(join(scratch,'res','drawable'));
  copy(join(android,'notify.xml'),join(scratch,'res','drawable','notify.xml'));
  const aapt2=join(tools,'aapt2.exe');
  run(aapt2,['compile','--dir','res','-o','res.zip']);
  run(aapt2,['link','-o','unsigned.apk','-I',platform,'--manifest',join(android,'AndroidManifest.xml'),'res.zip']);
  run(join(java,'javac.exe'),['-encoding','UTF-8','-source','8','-target','8','-bootclasspath',join(tools,'core-lambda-stubs.jar')+';'+platform,'-d',classes,...['MainActivity.java','AlertFeed.java','ResetJob.java','ResetWatch.java'].map(file=>join(android,file))]);
  const classFiles=readdirSync(classes,{recursive:true}).filter(n=>n.endsWith('.class')).map(n=>join(classes,n));
  run(join(java,'java.exe'),['-cp',join(tools,'lib','d8.jar'),'com.android.tools.r8.D8','--release','--lib',platform,'--min-api','28','--output',dex,...classFiles]);
  copy(join(dex,'classes.dex'),join(scratch,'classes.dex'));
  // Some Windows aapt2 builds store nested asset names with backslashes.
  // The JDK jar writer uses portable ZIP paths recognized by AssetManager.
  run(join(java,'jar.exe'),['uf','unsigned.apk','classes.dex','assets']);
  const entries=execFileSync(join(java,'jar.exe'),['tf','unsigned.apk'],{cwd:scratch,encoding:'utf8'}).split(/\r?\n/);
  for(const path of readdirSync(web,{recursive:true}).filter(p=>p!=='lib'))
    assert(entries.includes('assets/www/'+path.replaceAll('\\','/')),path);
  run(join(tools,'zipalign.exe'),['-p','4','unsigned.apk','aligned.apk']);
  const signer=(...args)=>run(join(java,'java.exe'),['-jar',join(tools,'lib','apksigner.jar'),...args]);
  signer('sign','--ks',process.env.TIBO_STORE,'--ks-key-alias','tibo','--ks-pass','env:TIBO_STORE_PASSWORD','--out',apk,'aligned.apk');
  signer('verify','--verbose','--print-certs',apk);
  run(join(tools,'zipalign.exe'),['-c','4',apk]);
  const checks=[apk,zip].map(f=>{
    assert(existsSync(join(scratch,f)));
    copy(join(scratch,f),join(dist,f));
    return createHash('sha256').update(read(join(dist,f))).digest('hex')+'  '+f;
  }).join('\n')+'\n';
  write(join(dist,'SHA256SUMS.txt'),checks);
  console.log(checks);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))build();
