// Run in promo/ with the dependencies from package.json and Microsoft YaHei.
import {createCanvas,loadImage,Path2D,GlobalFonts,Image} from '@napi-rs/canvas';
import qrCode from 'qrcode-generator';
import {archive,dataset} from '../scripts/dataset.mjs';
import {historyEntries,historyGrid} from '../public/history.js';
import {postcardData,paint} from '../public/postcard.js';
import {weeklyReplay,weeklyScore} from '../lib/weekly.mjs';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {planet} from '../public/planet.js';
import {hm,dayKey} from '../public/ui.js';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const art='../public/';
GlobalFonts.registerFromPath(art+'inter.woff2','Inter');
const canvas=createCanvas(1080,1920),g=canvas.getContext('2d');
const shape=new Path2D();
for(const ring of JSON.parse(readFileSync(art+'land.json'))){
  ring.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
}
globalThis.document={createElement:()=>createCanvas(2,2)};
globalThis.Image=class extends Image{
  set src(value){super.src=readFileSync('..'+value.replace('/earth-','/public/earth-'))}
  async decode(){if(!this.width)await new Promise((resolve,reject)=>{this.onload=resolve;this.onerror=reject})}
};
const records=JSON.parse(readFileSync('../data/seed.json'));
const reset=records.find(e=>e.id==='x-2138086935554113935');
const places=JSON.parse(readFileSync(art+'cities.json'));
const cities=['旧金山','北京','东京'].map(n=>places.find(p=>p.name===n));
let earth;
await new Promise(done=>{earth=planet(shape,done)});
const [icon,tips]=await Promise.all([loadImage(art+'icon-192.png'),loadImage(art+'tibo.png')]);
const showQR='https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/share.html';
const code=qrCode(0,'Q');code.addData(showQR);code.make();
const n=code.getModuleCount(),qr=createCanvas(8*(n+8),8*(n+8)),ink=qr.getContext('2d');
ink.fillStyle='#fff';ink.fillRect(0,0,qr.width,qr.height);ink.fillStyle='#04102a';
for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))ink.fillRect((4+x)*8,(4+y)*8,8,8);
const measured=Date.parse(reset.verifiedAt),tokyo=cities[2],card=createCanvas(1080,1350);
const month=day=>Number(day.slice(5,7))+'月'+Number(day.slice(8))+'日';
paint(card,postcardData(reset,tokyo,measured+1),tokyo,month,earth);
const history=historyGrid(historyEntries(records,archive,tokyo.zone,Date.parse('2026-12-31T14:00Z')),'2026-12-31','90');
const forecast=JSON.parse(readFileSync(art+'weekly-log.json')).forecasts[0];
const weeks=weeklyReplay(dataset);

mkdirSync('.tmp',{recursive:true});
const tau=2*Math.PI,rad=Math.PI/180,{cos,sin}=Math;
const white='#F4F9FF',cyan='#73DCFF',blue='#459aff',dim='#A9C1DF',mint='#75F9D7';
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**3;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
function line(x,y,X,Y,col,w=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=w;g.strokeStyle=col;g.stroke();
}
function box(x,y,w,h,r,c,b){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
  if(b){g.strokeStyle=b;g.lineWidth=1;g.stroke()}
}
function circle(x,y,r,c,b,w=1){
  g.beginPath();g.arc(x,y,r,0,tau);
  if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=w;g.stroke()}
}
function glow(x,y,r,c){
  const a=g.createRadialGradient(x,y,0,x,y,r);
  a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');circle(x,y,r,a);
}
function txt(s,x,y,size,color=white,weight=600,align='center'){
  g.font=weight+' '+size+'px "Inter","Microsoft YaHei"';
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(s,x,y,650);
}
function appear(t,delay,fn,distance=34){
  const f=ease((t-delay)/.35);
  if(!f)return;
  g.save();g.globalAlpha*=f;g.translate(0,(1-f)*distance);fn();g.restore();
}
function space(t){
  g.fillStyle='#030714';g.fillRect(0,0,720,1280);
  glow(360+sin(t)*76,620,638,'#0a3884bd');
  glow(650,80,470,'#163d824f');
  for(let i=1;i<760;i++){
    const x=(i*127.51+t*(1+i%4))%720,y=(i*1017.43+t*(1+i%3))%1280;
    g.globalAlpha=.21+.17*sin(i+t*1.7)+(i%29===0?.45:0);
    circle(x,y,i%31===0?1.48:.82,i%5?white:cyan);
  }
  g.globalAlpha=1;
}
function globe(t,x,y,r,lon){
  const tilt=19*rad;
  function view(c){
    const angle=(c.lon-lon)*rad,l=c.lat*rad,h=cos(l)*cos(angle);
    return [x+r*cos(l)*sin(angle),y-r*(sin(l)*cos(tilt)-h*sin(tilt)),sin(l)*sin(tilt)+h*cos(tilt)];
  }
  glow(x,y,1.55*r,'#135cff93');
  function ring(front,i){
    g.save();g.translate(x,y);g.rotate(i?.31:-.38);
    const a=r*(i?1.34:1.53),b=r*(i?.34:.3);
    g.lineWidth=1.4;g.strokeStyle=i?'#5899fa8c':'#67d9ff95';
    const start=front?0:Math.PI;
    g.beginPath();g.ellipse(0,0,a,b,0,start,start+Math.PI);g.stroke();
    let u=(t*(i?.14:.21)+i*.5)*tau;
    for(let k=0;k<3;k++,u+=tau/3){
      if((sin(u)>0)!==front)continue;
      const xx=cos(u)*a,yy=sin(u)*b;
      glow(xx,yy,21,'#55cfffba');circle(xx,yy,3.2,white);
    }
    g.restore();
  }
  ring(false,1);ring(false,0);
  earth(g,x,y,r,lon,tilt,904,measured);
  const rim=g.createRadialGradient(x,y,r*.5,x,y,r);
  rim.addColorStop(0,'#1b46ff00');rim.addColorStop(.72,'#1485ec09');rim.addColorStop(.95,'#269aff5a');rim.addColorStop(1,'#bbf8fff2');
  circle(x,y,r,rim,'#79dfffaf',2);
  const [sx,sy]=[x-.57*r,y-.8216*r];
  g.save();g.globalCompositeOperation='lighter';glow(sx,sy,134,'#1894ff93');glow(sx,sy,39,'#88efffcc');g.translate(sx,sy);g.scale(1,.022);glow(0,0,210,'#9aefffdf');g.restore();
  const visible=places.slice(0,80).map(view).filter(p=>p[2]>.1);
  for(const [j,p] of visible.entries()){
    if(j>8)break;
    const [ax,ay]=p,[bx,by]=visible[(j+5)%visible.length];
    const h=Math.min(100,Math.hypot(bx-ax,by-ay)*.25);
    g.beginPath();g.moveTo(ax,ay);g.quadraticCurveTo((ax+bx)/2,(ay+by)/2-h,bx,by);
    g.strokeStyle='#56bdff94';g.lineWidth=1.25;g.stroke();
    const v=(t*.4+.37*j)%1;
    const a=ax+(bx-ax)*v,b=ay+(by-ay)*v-2*v*(1-v)*h;
    glow(a,b,11,'#00baffcb');circle(a,b,2.2,white);
    glow(ax,ay,13,'#26c8ffc8');circle(ax,ay,3,white);
  }
  ring(true,0);ring(true,1);
  for(const c of cities){
    const [ax,ay,z]=view(c);
    if(z<.18)continue;
    const v=(t*.8+c.lat)%1;
    circle(ax,ay,8+22*v,null,'rgba(117,239,255,'+(1-v)+')',1.5);
    glow(ax,ay,21,'#00aaffed');circle(ax,ay,6,'white','#49ccff',2);
  }
}

const cuts=[0,3,7,11,15,19.5,24,28];
const left='left',right='right',slate='#0b1931f7',edge='#315074',sky='#85cbff';
function label(s,x,y,size=20,color=dim,align=left){
  txt(s,x,y,size,color,520,align);
}
function chip(x,y,w,s,active=false){
  box(x,y,w,45,22,active?'#153f48':'#12294a',active?'#286b73':'#36527a');
  txt(s,x+w/2,y+22,20,active?mint:sky,590);
}
function badge(t,n){
  g.drawImage(icon,50,70,50,50);
  txt('Tibo Reset',111,96,26,white,715,left);
  for(let j=0;j<7;j++){
    const x=420+j*35;
    box(x,94,27,4,2,j<n?mint:'#254365');
    if(j===n)box(x,94,Math.max(.01,27*clamp((t-cuts[n])/(cuts[n+1]-cuts[n]))),4,2,cyan);
  }
}
function head(a,b,u){
  appear(u,-.16,()=>txt(a,360,207,57,white,770),24);
  appear(u,-.02,()=>txt(b,360,283,59,cyan,760),25);
}
function check(x,y,r=18){
  circle(x,y,r,mint);
  g.lineJoin='round';g.lineCap='round';
  line(x-r*.44,y,x-r*.13,y+r*.29,'#0b3940',r*.18);
  line(x-r*.13,y+r*.29,x+r*.46,y-r*.31,'#0b3940',r*.18);
}
function tap(x,y,u){
  if(u<0||u>.56)return;
  g.save();g.globalAlpha*=1-u/.56;
  circle(x,y,16+ease(u/.6)*39,'#a2d6ff29',white,2.5);circle(x,y,11,'#def5ff');
  g.restore();
}
function panel(y,h){box(48,y,624,h,32,slate,edge)}
function bell(x,y,fill){
  circle(x,y,28,fill?'#1e5b58':'#1a4d95');
  g.save();g.translate(x-15,y-15);g.scale(1.25,1.25);
  g.strokeStyle=fill?mint:sky;g.lineWidth=1.8;g.lineJoin='round';g.lineCap='round';
  g.stroke(new Path2D('M18 9a6 6 0 1 0-12 0c0 5-2.5 5-2.5 8h17C20.5 14 18 14 18 9ZM10 20a2.5 2.5 0 0 0 4 0M12 2v1'));
  g.restore();
}
function notice(y,kind,headline,note){
  box(48,y,624,128,29,kind?'#09282fee':'#0b1e3df7',kind?'#419a89':'#3a6ead');
  bell(105,y+64,kind);
  txt(headline,151,y+44,26,white,670,left);
  label(note,151,y+85,21,kind?mint:sky);
}
function dial(x,y,at,col){
  circle(x,y,28,'#081931',col,1.5);
  const [h,m]=at.split(':').map(Number);
  for(let i=0;i<12;i++)circle(x+sin(i*tau/12)*23,y-cos(i*tau/12)*23,1,col);
  for(const [v,r] of [[h/12+m/720,14],[m/60,20]])
    line(x,y,x+sin(v*tau)*r,y-cos(v*tau)*r,col,3);
  circle(x,y,2.5,white);
}
function hook(t){
  globe(t,360,669+135*(1-ease(t/1.4)),261+185*(1-ease(t/1.53)),205+104*ease(t/3)+t*6);
  const grad=g.createLinearGradient(0,80,0,425);
  grad.addColorStop(0,'#030b1fff');grad.addColorStop(.72,'#041232da');grad.addColorStop(1,'#04123200');
  g.fillStyle=grad;g.fillRect(0,70,720,355);
  txt('Stop refreshing X.',360,208,62,white,760);
  appear(t,-.09,()=>txt('Catch the next',360,282,52,cyan,700));
  appear(t,.016,()=>txt('Codex reset.',360,350,66,cyan,795));
  appear(t,.54,()=>notice(874,0,'Tibo announced a Codex reset','@thsottiaux   /   Dec 29, 2026   ·   Replay'));
}
function convert(t,u){
  head('One deadline.','Three time zones.',u);
  const p=smooth((u-.52)/2.34);
  globe(t,360,543,171+(1-ease(u/.66))*65,238-110*p);
  appear(u,.63,()=>{box(46,454,140,40,20,'#08192ced','#316494');txt('World tour',116,474,19,sky,600)});
  appear(u,.09,()=>{box(146,660,428,61,29,'#061831f5','#38649e');
    txt('@thsottiaux   ·   By 6 PM PST',360,690,24,white,590)});
  cities.forEach((city,i)=>appear(u,.24+i*.39,()=>{
    const at=reset.at,y=782+i*97,active=i===2&&u>1.37,col=active?mint:sky;
    box(51,y-41,618,82,21,active?'#123f4b':slate,active?'#4daf9c':edge);
    const local=hm(at,city.zone),day=dayKey(at,city.zone);
    dial(100,y,local,col);txt(city.en,148,y,26,white,612,left);
    label('Dec '+day.slice(-2),437,y,21,active?mint:dim,'center');
    txt(local,639,y,42,col,660,right);
  }));
  tap(580,976,u-1.25);
}
function calendar(u){
  head('Save the date.','Get a reminder.',u);
  appear(u,.03,()=>{
    panel(358,409);
    txt('December 2026',84,415,29,white,690,left);
    chip(496,391,139,'Tokyo',true);
    const dx=82,dy=43;
    ['M','T','W','T','F','S','S'].forEach((k,i)=>txt(k,114+dx*i,482,19,dim,580));
    for(let i=1;i<=31;i++){
      const x=114+(i%7)*dx,y=530+Math.floor(i/7)*dy;
      const item=history.cells.find(c=>c.day==='2026-12-'+String(i).padStart(2,'0'));
      const obs=['measured','multi'].includes(item?.kind),old=item?.kind==='archived';
      if((obs||old)&&u>.11+i*.015)box(x-30,y-18,60,36,10,obs?'#0c464b':'#234274');
      if(i===30&&u>.72)box(x-30,y-18,60,36,10,'#277aff');
      txt(String(i),x,y,22,i===30?white:obs?mint:old?sky:dim,610);
    }
  });
  tap(278,702,u-.63);
  appear(u,.74,()=>{
    panel(789,242);
    label('Dec 30   /   Tokyo',87,834,23,white);
    const saved=u>1.7;
    box(358,810,277,48,23,saved?'#174541':'#265fc9');
    txt(saved?'✓  10 min alert set':'+  Add to calendar',496,834,21,saved?mint:white,620);
    line(85,877,635,877,edge);
    label('Deadline',188,917,21,sky,'center');
    txt(hm(reset.at,tokyo.zone),188,979,53,white,640);
    line(360,908,360,998,edge);
    label('Observed',520,917,21,mint,'center');
    txt(u>2.13?hm(reset.verifiedAt,tokyo.zone):'– – : – –',520,979,53,mint,640);
  });
  tap(511,834,u-1.58);
}
function replay(t,u){
  head('Rewind a reset.','Share the moment.',u);
  appear(u,.03,()=>{
    panel(338,315);
    txt('90 days',84,383,27,white,670,left);
    label(history.total+' resets',630,383,21,mint,right);
    const w=535/history.weeks;
    history.cells.forEach((c,i)=>{
      let x=93+Math.floor(i/7)*w,y=427+i%7*24;
      const f=ease((u-i*.007)/.24),selected=c.day==='2026-12-30';
      box(x,y,w-6,18,5,c.kind==='pad'?'#0b1931':c.kind==='archived'?'#3588ff':['measured','multi'].includes(c.kind)&&f>.2?mint:'#1e3350',selected&&u>.8?white:null);
    });
    circle(105,617,6,'#3588ff');label('Date only',121,617,20,sky);
    circle(337,617,6,mint);label('Observed',353,617,20,mint);
  });
  const x=93+Math.floor(history.cells.findIndex(c=>c.day==='2026-12-30')/7)*535/history.weeks;
  tap(x+15,484,u-.77);
  appear(u,.50,()=>{
    box(49,685,622,366,30,'#0a1932ec',edge);
    const p=ease((u-.54)/.74);
    g.save();g.translate(221,868);g.rotate(-.097+.085*p);g.scale(.84+.16*p,.84+.16*p);
    g.beginPath();g.roundRect(-125,-156,250,312,14);g.clip();g.drawImage(card,-125,-156,250,312);g.restore();
    label('REPLAY',395,761,18,mint);
    txt('Tokyo',395,815,34,white,700,left);
    txt('10:48',395,875,59,white,700,left);
    label('Dec 30, 2026',396,930,22,dim);
    chip(391,964,225,u>2.15?'✓  PNG ready':'Save postcard',u>2.15);
  });
  tap(520,979,u-2);
}
function odds(u){
  head('Another reset','next week?',u);
  appear(u,.03,()=>{
    panel(356,290);
    const chance=Math.round(forecast.p*100),v=ease((u-.18)/1.22);
    circle(208,501,102,'#081829','#1e3758',16);
    g.beginPath();g.lineCap='round';g.lineWidth=16;g.strokeStyle=mint;
    g.arc(208,501,102,-tau/4,-tau/4+tau*chance*v/100);g.stroke();
    txt(Math.round(chance*v)+'%',208,500,57,white,750);
    label('EXAMPLE FORECAST',352,427,20,mint);
    txt('Jan 4–10',349,496,45,white,700,left);
    label('2027  /  UTC',352,552,23,dim);
    label('At least one reset',352,592,23,sky);
  });
  appear(u,.62,()=>{
    panel(671,244);
    txt('Backtest',81,721,28,white,660,left);
    label(weeks.length+' weeks',634,721,23,sky,right);
    const current=clamp((u-.72)/1.55);
    weeks.forEach((w,i)=>{
      const h=92*w.p*ease((u-.62-i*.027)/.54);
      const x=83+13.6*i;
      box(x,842-h,9.2,Math.max(1,h),4,w.y?'#61e1cc':'#386daa');
    });
    const x=86+current*544;
    g.save();g.globalAlpha=.7;line(x,758,x,851,white,2);g.restore();
    circle(x,851,5,white);
    label('Brier score   '+weeklyScore(weeks).toFixed(3),81,878,21,white);
    label('Lower is better',635,878,20,dim,right);
  });
  // The existing static help icon stays still, as it does in the product.
  g.drawImage(tips,57,931,175,175*138/200);
  box(235,945,428,95,26,'#112945','#376294');
  label('Want to check my work?',258,975,23,white);
  label('View results    ›    Export CSV',258,1011,19,sky);
}
function alerts(u){
  head('Close the window.','Keep the alerts.',u);
  appear(u,.01,()=>{
    panel(349,247);
    for(let i=0;i<2;i++){
      const y=413+i*118,p=ease((u-.36-i*.72)/.25);
      bell(110,y,i);
      txt(i?'Reset observed':'Tibo announces a reset',156,y,26,white,590,left);
      box(543,y-23,93,46,23,p>0?'#287fff':'#314560');
      circle(567+45*p,y,18,white);tap(593,y,u-.26-i*.72);
    }
    line(87,472,631,472,edge);
  });
  appear(u,.67,()=>notice(642,0,'Tibo announced a Codex reset','Open for the latest details and local time.'));
  appear(u,1.63,()=>notice(790,1,'Codex reset observed','10:48 JST   ·   Timing varies by account.'));
  appear(u,2.12,()=>{
    chip(63,962,280,'Android   /   15 min',true);
    chip(365,962,292,'Windows tray   /   5 min',true);
    txt('Check intervals  ·  Delivery may vary',360,1045,21,dim,490);
  });
}
function end(t,u){
  globe(t,360,1504+110*(1-ease(u/1.3)),479,100+u*16);
  g.drawImage(icon,306,101,108,108);
  txt('Tibo Reset',360,286,75,white,770);
  txt('Catch the next Codex reset.',360,369,37,cyan,620);
  box(202,432,316,316,21,white);
  g.save();g.imageSmoothingEnabled=false;
  g.drawImage(qr,210,440,300,300);g.restore();
  txt('Scan to get the app',360,804,32,white,640);
  box(99,857,522,65,32,'#091931ee','#436bb4');
  txt('Android    /    Windows    /    Web',360,889,25,white,610);
  txt('English    ·    简体中文',360,972,23,white,560);
}
const subs=[
 [[0,'还在刷 X，等 Codex 重置呀？']],
 [[0,'美西傍晚六点'],[1.5,'在东京就是第二天上午十一点！']],
 [[0,'加入日历，提前十分钟提醒你。']],
 [[0,'点开历史记录，回放那一刻'],[2.30,'再发张明信片吧！']],
 [[0,'下周有戏吗？'],[1.28,'看看预测，再查查以前猜得准不准。']],
 [[0,'有新预告，或是重置完成'],[2.73,'都会提醒你。']],
 [[0,'扫码体验 Tibo Reset']]
];
function reel(t){
  g.resetTransform();g.scale(1.5,1.5);
  g.lineCap='round';g.globalAlpha=1;
  const i=cuts.findIndex(v=>v>t)-1,u=t-cuts[i];
  space(t);
  if(i===0)hook(t);
  if(i===1)convert(t,u);
  if(i===2)calendar(u);
  if(i===3)replay(t,u);
  if(i===4)odds(u);
  if(i===5)alerts(u);
  if(i===6)end(t,u);
  if(i<6)badge(t,i);
  const caption=subs[i].filter(([at])=>at<=u).at(-1)[1];
  g.font='600 30px "Inter","Microsoft YaHei"';
  const width=Math.min(670,g.measureText(caption).width+45);
  box(360-width/2,1092,width,66,28,'#040b19ee','#34557d');
  txt(caption,360,1126,30,white,600);
  txt(i===6?'Independent project   ·   Unofficial':'Data: codex-reset.com   /   Earth: NASA',360,1204,18,'#adc3e2',480);
  if(i>0&&u<.22){
    const v=clamp(u/.22);
    g.save();g.globalCompositeOperation='screen';
    const x=870*v-75,trail=g.createLinearGradient(x-375,0,x+55,0);
    trail.addColorStop(0,'#12295e00');trail.addColorStop(.855,'#0d66ee7a');trail.addColorStop(.875,'#7deaffc7');trail.addColorStop(1,'#2171ff00');
    g.fillStyle=trail;g.globalAlpha=1-v*.88;g.fillRect(x-375,0,430,1280);g.restore();
  }
}
function poster(){
  reel(2.38);
  const grad=g.createLinearGradient(0,1000,0,1280);
  grad.addColorStop(0,'#03071400');grad.addColorStop(.25,'#061128');grad.addColorStop(1,'#030918');
  g.fillStyle=grad;g.fillRect(0,1000,720,280);
  txt('别再刷 X 了！',360,1086,41,white,710);
  txt('Codex 重置，让它提醒你',360,1151,37,cyan,670);
  txt('Data: codex-reset.com   /   Earth: NASA',360,1211,17,dim,460);
}
if(process.argv.includes('--proof')){
  const strip=createCanvas(4*288,2*512),ctx=strip.getContext('2d');
  [2.4,5.7,10.2,13.9,18.3,22.9,26.5,-1].forEach((t,i)=>{
    t<0?poster():reel(t);ctx.drawImage(canvas,(i%4)*288,Math.floor(i/4)*512,288,512);
  });
  writeFileSync('proof.jpg',strip.toBuffer('image/jpeg',94));
}else{
  const mix=process.env.TIBO_MIX||'.tmp/mix.wav';
  if(!existsSync(mix))throw Error('Set TIBO_MIX to the 28-second audio mix. See README.md.');
  const p=spawn(ffmpeg.path,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','pipe:0',
    '-i',mix,'-map','0:v','-map','1:a','-c:a','aac','-b:a','192k','-ar','48000','-vcodec','libx264','-threads','5','-preset','veryfast',
    '-crf','19','-pix_fmt','yuv420p','-t','28','-metadata','title=Stop Refreshing X. Catch the Next Codex Reset.',
    '-metadata:s:a:0','language=zho','-movflags','+faststart',art+'tibo-reset.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const finished=once(p,'exit');
  for(let f=0;f<840;f++){
    reel(f/30);
    if(!p.stdin.write(Buffer.from(canvas.data())))await once(p.stdin,'drain');
    if(f%180===0)console.log('Rendered '+f+' / 840');
  }
  p.stdin.end();const [code]=await finished;
  if(code!==0)throw Error('Encoding failed');
  poster();writeFileSync(art+'tibo-cover.jpg',canvas.toBuffer('image/jpeg',92));
  console.log('Rendered 28 seconds of 1080 × 1920 video');
}
