// Run in promo/ with the dependencies from package.json and Microsoft YaHei.
import {createCanvas,loadImage,Path2D,GlobalFonts,Image} from '@napi-rs/canvas';
import {readFileSync,writeFileSync} from 'node:fs';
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
const [icon,qr]=await Promise.all([loadImage(art+'icon-192.png'),loadImage('../mobile-qr.png')]);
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
  g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(s,x,y);
}
function appear(t,delay,fn,distance=34){
  const f=ease((t-delay)/.55);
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
  earth(g,x,y,r,lon,tilt,858);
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
function stamp(t,n){
  g.drawImage(icon,49,58,48,48);
  txt('Tibo Reset',107,82,26,white,680,'left');
  for(let i=0;i<4;i++)box(495+i*45,80,34,4,2,i<n?cyan:'#234266');
  box(495+n*45,80,34*clamp((t-n*4)/4),4,2,cyan);
}
function reel(t){
  g.resetTransform();g.scale(1.5,1.5);
  const n=Math.floor(t/4),u=t%4;
  space(t);
  if(n<3)stamp(t,n);
  if(n===0){
    globe(t,360,728+186*(1-ease(u/1.45)),284+280*(1-ease(u/1.5)),225+135*ease(u/2.8)+u*5);
    appear(u,-.12,()=>txt('下次 Codex 重置',360,228,64,white,740));
    appear(u,.18,()=>txt('你这里是几点？',360,316,66,cyan,740));
    appear(u,.65,()=>{
      txt('自动追踪 @thsottiaux 的重置预告',360,1103,28,white,540);
      txt('TIBO RESET    /    GLOBAL CLOCK',360,1169,17,dim,550);
    });
  }else if(n===1){
    globe(t,360,568,228+88*(1-ease(u/.86)),5+94*ease(u/2.7)+u*2.1);
    appear(u,-.12,()=>txt('同一次重置，三地时间',360,210,50,white,720));
    appear(u,.15,()=>txt('12 月 30 日的镜像观测记录',360,282,25,cyan,550));
    cities.forEach((c,i)=>appear(u,.36+i*.22,()=>{
      const y=849+i*102;
      box(57,y-43,606,86,20,i===1?'#0d418cfa':'#0a1a34f7',i===1?'#459dff':'#244266');
      circle(91,y,5,i===1?mint:cyan);txt(c.name,116,y,29,white,645,'left');
      const at=reset.verifiedAt;
      txt(dayKey(at,c.zone).slice(5).replace('-','/'),382,y,25,dim,520);
      txt(hm(at,c.zone),625,y,46,i===1?white:cyan,620,'right');
    }));
    appear(u,1.1,()=>txt('点选城市，日历同步换算',360,1180,25,dim,530));
  }else if(n===2){
    appear(u,-.1,()=>txt('预告和观测，分开看',360,223,52,white,710));
    appear(u,.08,()=>txt('重置日历   /   北京时间',360,299,26,cyan));
    appear(u,.12,()=>{
      box(46,370,628,488,34,'#0b1831f5','#30538a');
      txt('2026 年 12 月',83,431,31,white,650,'left');
      circle(505,431,6,mint);txt('已观测',532,431,21,mint,510,'left');
      for(let d=0;d<7;d++)txt('一二三四五六日'[d],106+d*84.5,504,22,dim,520);
      for(let i=1;i<=31;i++){
        const x=106+(i%7)*84.5,y=562+Math.floor(i/7)*57;
        const hit=records.some(e=>e.verifiedAt&&dayKey(e.verifiedAt,'Asia/Shanghai')==='2026-12-'+String(i).padStart(2,'0'));
        const selected=i===30;
        if(hit&&u>.17+i*.022)box(x-33,y-24,66,48,13,selected?'#1b76ef':'#0e494d');
        txt(String(i),x,y,25,selected?white:hit?mint:dim,590);
      }
    });
    appear(u,.89,()=>{
      box(46,887,628,192,27,'#0b1c38f4','#25528e');
      txt('12 月 30 日',81,932,24,white,610,'left');
      line(360,954,360,1049,'#2e4971');
      txt('预告截止',192,976,20,dim,450);txt('镜像观测',519,976,20,dim,450);
      txt(hm(reset.at,'Asia/Shanghai'),192,1027,46,cyan,640);
      txt(hm(reset.verifiedAt,'Asia/Shanghai'),519,1027,46,mint,640);
    });
    appear(u,1.28,()=>txt('点开记录，回看原推',360,1157,25,dim,530));
  }else{
    globe(t,360,1310+200*(1-ease(u/1.23)),446,223+24*u);
    appear(u,-.16,()=>{g.drawImage(icon,297,96,126,126);txt('Tibo Reset',360,283,78,white,740)});
    appear(u,.08,()=>txt('把重置日历装进口袋',360,377,36,cyan,650));
    appear(u,.24,()=>{
      box(215,469,290,290,21,'white');g.imageSmoothingEnabled=false;
      g.drawImage(qr,222,476,276,276);
      txt('扫码打开网页版',360,818,28,white,600);
    });
    appear(u,.45,()=>{box(181,1147,358,48,24,'#061128ce');txt('独立项目  ·  非 OpenAI 官方产品',360,1171,21,white,490)});
  }
  if(n<3&&u>3.68||n>0&&u<.23){
    const v=u>3?1-smooth((4-u)/.32):1-smooth(u/.23);
    g.globalAlpha=v*.96;g.fillStyle='#061636';g.fillRect(0,0,720,1280);glow(360,640,700,'#1852c9cc');
    g.globalAlpha=1;
  }
}
if(process.argv.includes('--proof')){
  const strip=createCanvas(4*315,560),ctx=strip.getContext('2d');
  [2.7,6.3,10.6,14.6].forEach((t,i)=>{reel(t);ctx.drawImage(canvas,i*315,0,315,560)});
  writeFileSync('proof.jpg',strip.toBuffer('image/jpeg',92));
}else{
  const p=spawn(ffmpeg.path,['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','pipe:0','-an','-vcodec','libx264','-threads','4','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',art+'tibo-reset.mp4'],{stdio:['pipe','ignore','inherit']});
  const finished=once(p,'exit');
  for(let f=0;f<480;f++){
    reel(f/30);
    if(f===78)writeFileSync(art+'tibo-cover.jpg',canvas.toBuffer('image/jpeg',90));
    if(!p.stdin.write(Buffer.from(canvas.data())))await once(p.stdin,'drain');
    if(f%120===0)console.log('Scene '+(1+f/120));
  }
  p.stdin.end();
  const [code]=await finished;
  if(code!==0)throw Error('Encoding failed');
  console.log('Rendered 16 seconds of 1080 × 1920 video');
}
