// Run in promo/ with the dependencies from package.json and Microsoft YaHei.
import {createCanvas,loadImage,Path2D,GlobalFonts,Image} from '@napi-rs/canvas';
import {archive,dataset} from '../scripts/dataset.mjs';
import {historyEntries,historyGrid} from '../public/history.js';
import {postcardData,paint} from '../public/postcard.js';
import {weeklyReplay,weeklyScore} from '../lib/weekly.mjs';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {planet} from '../public/planet.js';
import {hm,dayKey} from '../public/ui.js';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const art='../public/';
GlobalFonts.registerFromPath(art+'inter.woff2','Inter');
const wide=process.argv.includes('--wide');
const W=wide?1920:1080,H=wide?1080:1920;
const suffix=wide?'-wide':'';
const canvas=createCanvas(W,H),g=canvas.getContext('2d');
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

const cuts=[0,3,7,11,15,19.5,24.7,28];
// Show a delivery goal for the historical X post, never a measured notification time.
const posted=Date.parse(reset.postedAt);
const alertWindow='Posted '+hm(posted,tokyo.zone)+'   ·   Alert goal '+hm(posted+10*60000,tokyo.zone)+' JST';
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
  appear(t,.54,()=>notice(874,0,'Tibo announced a Codex reset','@thsottiaux   ·   Dec 29, 2026   /   Replay'));
}
function convert(t,u){
  head('One deadline.','Three time zones.',u);
  const p=smooth((u-.52)/2.34);
  globe(t,360,543,171+(1-ease(u/.66))*65,238-110*p);
  appear(u,.63,()=>{box(46,454,140,40,20,'#08192ced','#316494');txt('World tour',116,474,19,sky,600)});
  appear(u,.09,()=>{box(146,660,428,61,29,'#061831f5','#38649e');
    txt('@thsottiaux   ·   By 6 PM PST',360,690,24,white,590)});
  zoneRows(u);
}
function zoneRows(u){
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
  head('Save the date.','Compare times.',u);
  dateGrid(u);dateResult(u);
}
function dateGrid(u){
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
}
function dateResult(u){
  appear(u,.74,()=>{
    panel(789,242);
    label('Dec 30   /   Tokyo',87,834,23,white);
    const saved=u>1.7;
    box(358,810,277,48,23,saved?'#174541':'#265fc9');
    txt(saved?'✓  Event saved':'+  Add to calendar',496,834,21,saved?mint:white,620);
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
  resetGrid(u);postcardPreview(u);
}
function resetGrid(u){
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
}
function postcardPreview(u){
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
  forecastDial(u);backtest(u);tip();
}
function forecastDial(u){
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
}
function backtest(u){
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
}
function tip(){
  // The existing static help icon stays still, as it does in the product.
  g.drawImage(tips,57,931,175,175*138/200);
  box(235,945,428,95,26,'#112945','#376294');
  label('Want to check my work?',258,975,23,white);
  label('View results    ›    Export CSV',258,1011,19,sky);
}
function alerts(u){
  head('From post to alert','10-minute target',u);
  alertOptions(u);alertPreview(u);
}
function alertOptions(u){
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
}
function alertPreview(u){
  appear(u,.35,()=>notice(642,0,'Tibo announced a Codex reset',alertWindow));
  appear(u,1.51,()=>notice(790,1,'Codex reset observed',hm(measured,tokyo.zone)+' JST   ·   Timing varies by account.'));
  appear(u,1.14,()=>{
    chip(63,962,280,'Android   /   15 min',true);
    chip(365,962,292,'Windows tray   /   5 min',true);
    txt('Background checks   ·   Alerts can arrive later',360,1045,21,dim,490);
  });
}
// Animate the clock from icon.svg above a slowly turning horizon.
function signature(u,x,y,size){
  const p=ease((u+.02)/.93),r=size*(.82+.18*p)/2;
  glow(x,y,r*2.28,'#275aff74');
  g.save();g.translate(x,y);g.scale(r/256,r/256);g.translate(-256,-256);
  g.lineCap='round';g.lineJoin='round';
  const grad=g.createLinearGradient(122,132,349,431);
  grad.addColorStop(0,'#65dcff');grad.addColorStop(.46,'#349aff');grad.addColorStop(1,'#3159ff');
  g.save();g.translate(256,256);g.rotate((1-p)*tau*.75);g.translate(-256,-256);
  g.strokeStyle=grad;g.lineWidth=50;
  g.stroke(new Path2D('M125 362A168.5 168.5 0 1 0 116 162'));
  g.fillStyle=grad;g.fill(new Path2D('M84 149Q83 139 95 143L186 173Q199 178 188 187L102 252Q91 261 90 247Z'));
  g.restore();
  g.translate(256,256);g.rotate((p-1)*tau);
  g.lineWidth=42;g.strokeStyle=white;g.stroke(new Path2D('M0 -101V0L68 43'));g.restore();
}
function end(t,u){
  const x=wide?640:360,width=wide?1280:720,h=wide?720:1280;
  const horizon=(wide?540:831)+(1-ease(u/1.6))*99;
  const r=wide?955:512;
  globe(t,x,horizon+r,r,90+u*10);
  const shade=g.createLinearGradient(0,horizon,0,h);
  shade.addColorStop(0,'#030a1a00');shade.addColorStop(1,'#020713c9');
  g.fillStyle=shade;g.fillRect(0,horizon,width,h-horizon);
  const flare=.5+.5*smooth(u/.98);
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha=flare;
  glow(x,horizon,114,'#1b7defaa');glow(x,horizon,30,'#a2f7ffff');
  g.translate(x,horizon);g.scale(1,.018);glow(0,0,347,'#82d8ffea');g.restore();
  signature(u,x,wide?123:242,wide?150:215);
  appear(u,-.06,()=>txt('Tibo Reset',x,wide?254:414,wide?96:91,white,790),20);
  appear(u,.11,()=>txt('Catch the next Codex reset.',x,wide?340:523,wide?39:38,cyan,625),16);
  appear(u,.28,()=>{
    const y=wide?429:666;
    line(x-100,y-43,x+100,y-43,'#466ea1',1);
    txt('Android     /     Windows     /     Web',x,y,wide?23:27,white,560);
    txt('English    ·    简体中文',x,y+(wide?42:56),wide?19:23,dim,530);
  },14);
}
const subtitles=JSON.parse(readFileSync('narration.json','utf8'));
const captionAt=t=>subtitles.find(([from,to])=>from<=t&&t<to)[2];
// The two edits share the timeline, voice, controls and data. Widescreen uses a
// 1280 × 720 stage with individual panels laid out at their own focal points.
function place(x,y,s,ox,oy,draw){
  g.save();g.translate(x,y);g.scale(s,s);g.translate(-ox,-oy);draw();g.restore();
}
function wideSky(t){
  g.fillStyle='#020614';g.fillRect(0,0,1280,720);
  glow(936+110*cos(t*.64),369,707,'#104092d3');
  glow(280+62*sin(t*.69),292,534,'#0a2f6755');
  for(let i=1;i<830;i++){
    const x=(i*127.51+t*(1+i%4))%1280,y=(i*1017.43+t*(1+i%3))%720;
    g.globalAlpha=.21+.17*sin(i+t*1.7)+(i%29===0?.45:0);
    circle(x,y,i%31===0?1.4:.79,i%5?white:cyan);
  }
  g.globalAlpha=1;
}
function wideBadge(t,i){
  g.drawImage(icon,67,42,42,42);
  txt('Tibo Reset',119,64,23,white,700,left);
  const section=['OVERVIEW','WORLD CLOCK','CALENDAR','HISTORY','FORECAST','ALERTS'][i];
  txt(section,947,65,15,sky,610,right);
  for(let j=0;j<7;j++){
    const x=967+j*36;
    box(x,62,27,4,2,j<i?mint:'#345072');
    if(j===i)box(x,62,Math.max(.01,27*clamp((t-cuts[i])/(cuts[i+1]-cuts[i]))),4,2,cyan);
  }
}
function wideHead(u,a,b,y=190,size=55){
  appear(u,-.17,()=>txt(a,72,y,size,white,760,left),22);
  appear(u,-.04,()=>txt(b,72,y+size*1.18,size,cyan,760,left),22);
}
function worldIntro(t,poster){
  const close=1-ease(t/1.55);
  globe(t,957+140*close,365+90*close,253+191*close,poster?282:134+83*ease(t/3)+t*6);
  const grad=g.createLinearGradient(450,0,779,0);
  grad.addColorStop(0,'#03091a82');grad.addColorStop(1,'#03091a00');
  g.fillStyle=grad;g.fillRect(0,0,800,720);
  if(poster){
    txt('别再刷 X 了！',72,212,72,white,760,left);
    txt('Codex 重置，',72,311,76,cyan,760,left);
    txt('让它提醒你',72,404,76,cyan,760,left);
    label('Stop Refreshing X. Catch the Next Codex Reset.',76,516,23,white);
    return;
  }
  txt('Stop refreshing X.',72,209,64,white,770,left);
  appear(t,-.09,()=>txt('Catch the next',72,291,68,cyan,745,left));
  appear(t,.016,()=>txt('Codex reset.',72,378,80,cyan,795,left));
  place(351,508,.90,360,938,()=>appear(t,.54,()=>notice(874,0,'Tibo announced a Codex reset','@thsottiaux   ·   Dec 29, 2026   /   Replay')));
}
function zoneTour(t,u){
  const p=smooth((u-.55)/2.42);
  globe(t,957,365,253,235-108*p);
  wideHead(u,'One deadline.','Three time zones.',160,56);
  appear(u,.08,()=>label('@thsottiaux    /    By 6 PM PST    ·    Dec 29, 2026',76,297,22,dim));
  place(335,466,.85,360,879,()=>zoneRows(u));
  appear(u,.18,()=>{
    const c=p>.51?2:0;
    box(797,514,320,71,24,'#051327ee','#376eaf');
    txt(cities[c].en,820,550,23,white,640,left);
    txt(hm(reset.at,cities[c].zone),1095,550,32,mint,670,right);
  });
}
function wideCalendar(u){
  wideHead(u,'Save the date.','Compare times.',196,58);
  place(340,447,.86,360,910,()=>dateResult(u));
  place(927,363,.92,360,562,()=>dateGrid(u));
}
function wideReplay(u){
  wideHead(u,'Rewind a reset.','Share the moment.',167,55);
  place(350,447,.89,360,496,()=>resetGrid(u));
  appear(u,.12,()=>{
    const p=ease((u-.18)/.76);
    g.save();g.translate(924,319);g.rotate(-.12+.12*p);g.scale(.78+.15*p,.78+.15*p);
    glow(0,0,361,'#4b9aff77');
    g.save();g.rotate(.085);box(-155,-193,348,435,19,'#0f2d57','#2e69ad');g.restore();
    box(-174,-217,348,434,20,'#05101b','#74bcff');
    g.beginPath();g.roundRect(-173,-216,346,432,20);g.clip();
    g.drawImage(card,-173,-216,346,432);g.restore();
  });
  appear(u,.87,()=>chip(806,546,236,u>2.15?'✓  PNG ready':'Save postcard',u>2.15));
  tap(968,568,u-2);
}
function wideOdds(u){
  wideHead(u,'Another reset','next week?',181,60);
  place(340,449,.857,360,501,()=>forecastDial(u));
  place(921,318,.94,360,793,()=>backtest(u));
  place(921,518,.94,360,992,tip);
}
function wideAlerts(u){
  wideHead(u,'From post to alert','10-minute target',204,53);
  place(337,453,.85,360,472,()=>alertOptions(u));
  appear(u,0,()=>label('BACKGROUND ALERTS    /    TOKYO EXAMPLE',673,160,17,sky));
  place(939,391,.862,360,845,()=>alertPreview(u));
}
function widescreen(t,poster=false){
  g.resetTransform();g.scale(1.5,1.5);
  g.lineCap='round';g.globalAlpha=1;
  const i=cuts.findIndex(v=>v>t)-1,u=t-cuts[i];
  wideSky(t);
  if(i===0)worldIntro(t,poster);
  if(i===1)zoneTour(t,u);
  if(i===2)wideCalendar(u);
  if(i===3)wideReplay(u);
  if(i===4)wideOdds(u);
  if(i===5)wideAlerts(u);
  if(i===6)end(t,u);
  if(i<6)wideBadge(t,i);
  if(!poster){
    const caption=captionAt(t);
    g.font='600 27px "Inter","Microsoft YaHei"';
    const w=g.measureText(caption).width+44;
    box(640-w/2,616,w,53,22,'#030919ee','#294264');
    txt(caption,640,643,27,white,600);
  }
  label(i===6?'Independent project   ·   Unofficial':'Data: codex-reset.com   /   Earth: NASA',72,659,14,dim);
  if(i>1&&u<.25){
    const v=clamp(u/.25),x=1430*v-75;
    g.save();g.globalCompositeOperation='screen';
    const band=g.createLinearGradient(x-492,0,x+74,0);
    band.addColorStop(0,'#12295e00');band.addColorStop(.855,'#0d66ee7a');band.addColorStop(.875,'#7deaffc7');band.addColorStop(1,'#2171ff00');
    g.fillStyle=band;g.globalAlpha=1-v*.88;g.fillRect(x-492,0,566,720);g.restore();
  }
}
function reel(t){
  if(wide)return widescreen(t);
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
  const caption=captionAt(t);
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
  if(wide)return widescreen(2.38,true);
  reel(2.38);
  const grad=g.createLinearGradient(0,1000,0,1280);
  grad.addColorStop(0,'#03071400');grad.addColorStop(.25,'#061128');grad.addColorStop(1,'#030918');
  g.fillStyle=grad;g.fillRect(0,1000,720,280);
  txt('别再刷 X 了！',360,1086,41,white,710);
  txt('Codex 重置，让它提醒你',360,1151,37,cyan,670);
  txt('Data: codex-reset.com   /   Earth: NASA',360,1211,17,dim,460);
}
if(process.argv.includes('--proof')){
  const w=wide?576:288,h=wide?324:512,cols=wide?2:4;
  const strip=createCanvas(cols*w,8/cols*h),ctx=strip.getContext('2d');
  [2.4,5.7,10.2,13.9,18.3,22.9,26.5,-1].forEach((t,i)=>{
    t<0?poster():reel(t);ctx.drawImage(canvas,(i%cols)*w,Math.floor(i/cols)*h,w,h);
  });
  writeFileSync(wide?'.tmp/proof-wide.jpg':'proof.jpg',strip.toBuffer('image/jpeg',94));
}else{
  let mix=process.env.TIBO_MIX||'.tmp/instrumental.wav';
  let audioArgs=['-c:a','aac','-b:a','192k','-ar','48000'];
  if(!process.env.TIBO_MIX&&!existsSync(mix)){
    // The published cuts share the same score. Remux it without another lossy encode.
    const existing=art+'tibo-reset'+suffix+'.mp4';
    mix='.tmp/score'+suffix+'.m4a';
    execFileSync(ffmpeg.path,['-loglevel','error','-y','-i',existing,'-map','0:a:0','-c:a','copy',mix],{windowsHide:true});
    audioArgs=['-c:a','copy'];
  }
  if(!existsSync(mix))throw Error('Set TIBO_MIX to the 28-second audio mix. See README.md.');
  const p=spawn(ffmpeg.path,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r','30','-i','pipe:0',
    '-i',mix,'-map','0:v','-map','1:a',...audioArgs,'-vcodec','libx264','-threads','5','-preset','veryfast',
    '-crf','19','-pix_fmt','yuv420p','-t','28','-metadata','title=Stop Refreshing X. Catch the Next Codex Reset.',
    '-metadata:s:a:0','language=zxx','-movflags','+faststart',art+'tibo-reset'+suffix+'.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const finished=once(p,'exit');
  for(let f=0;f<840;f++){
    reel(f/30);
    if(!p.stdin.write(Buffer.from(canvas.data())))await once(p.stdin,'drain');
    if(f%180===0)console.log('Rendered '+f+' / 840');
  }
  p.stdin.end();const [code]=await finished;
  if(code!==0)throw Error('Encoding failed');
  poster();writeFileSync(art+'tibo-cover'+suffix+'.jpg',canvas.toBuffer('image/jpeg',92));
  console.log('Rendered 28 seconds of '+W+' × '+H+' video');
}
