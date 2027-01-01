import {daylight} from './sun.js';
import {en,t,cityName} from './language.js';
import { $, node, icon, offsetLabel } from './ui.js';
import { resetStamp,resetText,markTime,mapTitle } from './reset.js';
import { read, save } from './data.js';
import { planet } from './planet.js';

const rad=Math.PI/180, tau=2*Math.PI, {sin,cos}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const ease=v=>1-(1-v)**3;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const wrap=x=>((x%360)+540)%360-180;

function stardust(canvas){
  const g=canvas.getContext('2d');
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    canvas.width=w*2;canvas.height=h*2;g.scale(2,2);
    let seed=37;
    function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
    for(let i=0;i<w*h/620;i++){
      const x=rand()*w,y=rand()*h;
      const radius=.28+.8*Math.pow(rand(),5);
      g.fillStyle=i%5?'#a1caff':'#fff';
      g.globalAlpha=(rand()*.78+.12)*(.15+.85*Math.min(x/(w*.55),1));
      g.beginPath();g.arc(x,y,radius,0,tau);g.fill();
      if(i%44===0){
        g.fillRect(x-2,y-.23,4,.46);g.fillRect(x-.23,y-2,.46,4);
        g.globalAlpha*=.2;g.beginPath();g.arc(x,y,3,0,tau);g.fill();
      }
    }
  }).observe(canvas);
}

function xyz(c){
  const x=c.lon*rad,y=c.lat*rad;
  return [cos(y)*sin(x),sin(y),cos(y)*cos(x)];
}
function pathBetween(a,b){
  const u=xyz(a),v=xyz(b);
  const angle=Math.acos(clamp(u.reduce((sum,n,i)=>sum+n*v[i],0),-1,1));
  const route=[];
  if(angle<.12||angle>3.1)return route;
  for(let i=0;i<=72;i++){
    const t=i/72,s=sin(angle*(1-t)),e=sin(angle*t);
    const r=(1+Math.min(.22,.152*angle)*sin(Math.PI*t))/sin(angle);
    route.push(u.map((n,j)=>r*(s*n+e*v[j])));
  }
  return route;
}

export function mountGlobe(land,cities,selectCity,current,expand,event){
  const canvas=$('#sky'),orb=$('#orb'),g=canvas.getContext('2d'), layer=$('#sites'), tip=$('#peek');
  const map=$('#map'),hud=$('.tourHUD');
  stardust($('.stars'));
  const backdrop=node('canvas','stars');map.prepend(backdrop);stardust(backdrop);
  const byName=name=>cities.find(c=>c.name===name);
  const stops=['旧金山','纽约','里约热内卢','伦敦','开罗','迪拜','新德里','北京','新加坡','东京','悉尼','檀香山'].map(byName).filter(Boolean);
  const hubs=[...stops,...['开普敦','圣保罗','巴黎','首尔','莫斯科','洛杉矶','雅加达','墨西哥城','奥克兰','安克雷奇','内罗毕','多伦多','曼谷','马尼拉','利马','珀斯','伊斯坦布尔'].map(byName).filter(Boolean)];
  const coords=new Map(cities.map(c=>[c,xyz(c)]));
  let focus=current,links=[],tags=[],drag,free=false,active=true,inView=true,frame,ready=false;
  let W=0,H=0,cx,cy,R,r0,dpi,small,zoom=1,lat,lon,sp,cp,sl,cl,start=0,prev=0,elapsed=0,transition;
  let tour=false,stop=0,paused=false,travel=0,restoreFull=false;
  const intro=new URLSearchParams(location.search).get('intro')==='1';
  let enabled=intro||read('tibo:motion',!motion.matches);
  const toggle=$('#motion');
  function motionSwitch(){
    const label=enabled?t("Pause",'暂停动效'):t("Play",'播放动效');
    toggle.innerHTML=icon(enabled?'pause':'play')+'<span>'+label+'</span>';
    toggle.title=enabled?label:t("Play the globe intro",'播放地球开场动画');
    toggle.setAttribute('aria-label',label);
    toggle.classList.toggle('play',!enabled);toggle.hidden=false;
  }
  toggle.onclick=()=>{
    enabled=!enabled;save('tibo:motion',enabled);
    motionSwitch();
    if(enabled){start=performance.now();scale(1);setFocus(current,true)}
    wake();
  };
  motionSwitch();
  let finishArt;
  const art=new Promise(resolve=>{finishArt=resolve});
  const drawPlanet=planet(land,()=>{ready=true;finishArt(drawPlanet);start=performance.now();wake()});
  function center(c){
    return {lon:(c.lon??105)-(c.lon==null?0:17),lat:clamp((c.lat??32)*.52,-38,38)};
  }
  function makeRoutes(){
    const c=focus.lon==null?byName('北京'):focus;
    if(!c)return;
    links=['旧金山','纽约','伦敦','开普敦','迪拜','东京','新加坡','北京','悉尼','圣保罗'].map(byName)
      .filter(other=>other&&other!==c).map(other=>pathBetween(c,other)).filter(route=>route.length);
  }
  function setFocus(city,first=false){
    focus=city;free=false;tip.hidden=true;drag=null;
    const goal=center(city);
    if(first){lon=goal.lon-112;lat=goal.lat}
    if(!ready&&!first)start=0;
    transition={from:lon,tilt:lat,delta:first?112:wrap(goal.lon-lon),to:goal.lat,
      at:performance.now(),length:first?2480:tour?2240:1400,first};
    makeRoutes();clearLabels();
    if(tour)updateClock();
    wake();
  }
  function size(){
    W=orb.clientWidth;H=orb.clientHeight;
    if(!W||!H)return;
    dpi=Math.min(2,Math.max(1.35,devicePixelRatio||1),2100/W);
    canvas.width=Math.round(W*dpi);canvas.height=Math.round(H*dpi);
    g.setTransform(dpi,0,0,dpi,0,0);
    small=W<525;
    const portrait=tour&&W/H<1.06;
    cx=W*(tour&&!portrait?.692:.513);cy=H*(portrait?.565:.49);
    r0=tour?(portrait?Math.min(W*.418,H*.267):Math.min(W*.275,H*.38)):Math.min(H*.419,W*(small?.362:.324));
    clearLabels();wake();
  }
  function view(v){
    const [a,b,c]=v,x=a*cl-c*sl,z=a*sl+c*cl,y=b*cp-z*sp;
    return {x:cx+R*x,y:cy-R*y,z:b*sp+z*cp,visible:b*sp+z*cp>=0||x*x+y*y>1.001};
  }
  function project(c){return view(coords.get(c)||xyz(c))}
  function circle(x,y,r,fill,stroke,width=.8){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  }
  function glow(x,y,r,stops){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([v,c])=>gradient.addColorStop(v,c));
    circle(x,y,r,gradient);
  }
  function spark(x,y,a,scale=1){
    g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);
    glow(0,0,17,[[0,'#fff'],[.105,'#d4ffff'],[.26,'#38daff90'],[1,'#298aff00']]);
    const light=g.createLinearGradient(-44,0,2,0);
    light.addColorStop(0,'#138aff00');light.addColorStop(.85,'#5fd6ff');light.addColorStop(1,'white');
    g.beginPath();g.moveTo(-44,0);g.lineTo(0,-1.15);g.lineTo(1.8,0);g.lineTo(0,1.15);g.fillStyle=light;g.fill();g.restore();
  }
  function orbit(t,front){
    for(let i=0;i<2;i++){
      const a=R*(i?1.39:1.64),b=R*(i?.31:.36),angle=i?.31:-.355;
      g.save();g.translate(cx,cy);g.rotate(angle);
      const half=front?0:Math.PI;
      g.lineWidth=i?.65:.9;
      g.strokeStyle=i?'#83bfff60':'#5abfff8a';
      g.beginPath();g.ellipse(0,0,a,b,0,half,half+Math.PI);g.stroke();
      g.strokeStyle=i?'#8cd6ff36':'#87deff42';g.setLineDash([1,5]);
      g.beginPath();g.ellipse(0,0,a+5,b+5,0,half,half+Math.PI);g.stroke();
      g.setLineDash([]);
      for(let j=0;j<2;j++){
        const v=((t/(i?15:11)+.12+i*.23+j*.5)%1)*tau;
        if((v<Math.PI)!==front)continue;
        spark(a*cos(v),b*sin(v),Math.atan2(b*cos(v),-a*sin(v)),(i?.62:.91)*(small?.78:1));
      }
      g.restore();
    }
  }
  function sphere(t){
    glow(cx,cy,1.47*R,[[0,'#0751fe00'],[.59,'#0b46fe00'],[.676,'#0084ff9e'],[.709,'#006dff60'],[.8,'#0854f323'],[1,'#0a38ff00']]);
    orbit(t,false);
    g.save();
    circle(cx,cy,R,'#0b234b');g.clip();
    const moving=drag?.moved||transition&&transition.tilt!==transition.to;
    drawPlanet(g,cx,cy,R,lon,lat*rad,Math.round(clamp(2*r0*zoom*dpi,320,moving?442:1060)),event?.replay?Date.parse(event.at):null);
    const shade=g.createLinearGradient(cx-.52*R,cy-.85*R,cx+.52*R,cy+.85*R);
    shade.addColorStop(0,'#8ce9ffb3');shade.addColorStop(.1,'#1b80ff44');shade.addColorStop(.34,'#0848dd00');shade.addColorStop(.65,'#0108241f');shade.addColorStop(1,'#000513cc');
    circle(cx,cy,R,shade);
    glow(cx,cy,R,[[0,'#1363ff00'],[.76,'#065bfd00'],[.946,'#1289ff34'],[.985,'#30bbff9c'],[1,'#c1faff']]);
    g.restore();
    const rim=g.createLinearGradient(cx,cy-R,cx,cy+R);
    rim.addColorStop(0,'#e8ffff');rim.addColorStop(.45,'#3fd2ff');rim.addColorStop(1,'#196aff70');
    circle(cx,cy,R,null,rim,1.25);
    const a=-2.13+.048*sin(t*.24),x=cx+cos(a)*R,y=cy+sin(a)*R;
    g.save();g.globalCompositeOperation='lighter';
    glow(x,y,R*.48,[[0,'#ffffff'],[.04,'#96f5ffeb'],[.18,'#39baff8a'],[.42,'#0b75ff46'],[1,'#033dff00']]);
    g.translate(x,y);g.rotate(-.08);g.scale(1,.014);
    glow(0,0,R*.97,[[0,'#f5ffffdc'],[.42,'#39baff44'],[1,'#0a51ff00']]);
    g.restore();
  }
  // Speed lines slow to a stop and a pulse radiates from the selected city.
  function arrival(u){
    g.save();g.globalCompositeOperation='lighter';
    if(u<.53){
      const phase=u/.53;
      g.globalAlpha=.76*(1-phase);
      for(let j=0;j<170;j++){
        const a=j*2.39996,q=(j*.381966+phase*.8)%1;
        const r=R*(.64+q*1.45),end=r+R*(.012+.21*q)*(1-phase);
        if(r<R)continue;
        g.beginPath();g.moveTo(cx+cos(a)*r,cy+sin(a)*r);g.lineTo(cx+cos(a)*end,cy+sin(a)*end);
        g.strokeStyle=j%3?'#408dff':'#97e4ff';g.lineWidth=j%4?.55:1.2;g.stroke();
      }
    }
    if(u>.32&&focus.lon!=null){
      const p=project(focus),v=(u-.32)/.68,r=R*(.02+1.6*v);
      if(p.z>0){
        circle(cx,cy,R);g.clip();g.globalAlpha=1-v;
        glow(p.x,p.y,r,[[0,'#2866ff00'],[.67,'#2966ff04'],[.98,'#3ba3ff79'],[1,'#8efaff99']]);
      }
    }
    g.restore();
  }
  function connections(t,amount){
    g.save();g.globalCompositeOperation='lighter';
    for(let i=0;i<links.length;i++){
      const pts=links[i].map(view);
      const head=((t/(3.2+.26*i)+.34*i)%1)*72;
      g.beginPath();let down=false;
      for(let j=0;j<pts.length*amount;j++){
        const p=pts[j];
        if(!p.visible){down=false;continue}
        if(down)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);
        down=true;
      }
      g.lineWidth=small?.65:.85;g.strokeStyle=i%3===0?'#99bfff78':'#38b9ff73';g.stroke();
      if(head>72*amount)continue;
      for(let j=Math.max(1,Math.floor(head)-14);j<=head;j++){
        const p=pts[j],b=pts[j-1];if(!p.visible||!b.visible)continue;
        g.beginPath();g.moveTo(b.x,b.y);g.lineTo(p.x,p.y);
        g.strokeStyle='rgba(66,185,255,'+(.9*(1-(head-j)/15))+')';g.lineWidth=1.45;g.stroke();
      }
      const p=pts[Math.floor(head)];
      if(p.visible)circle(p.x,p.y,1.65,'#f7ffff');
    }
    for(const c of hubs){
      const p=project(c);if(p.z<.07)continue;
      circle(p.x,p.y,1.4,'#74ceff');circle(p.x,p.y,3.1,null,'#337dff70');
    }
    g.restore();
  }
  function clearLabels(){layer.replaceChildren();tags=[]}
  function labels(){
    clearLabels();
    if(tour||drag?.moved)return;
    const picked=[];
    const spots=[focus,...hubs].filter(c=>c.lon!=null).map(c=>({c,...project(c)}))
      .filter(p=>p.z>.1&&p.x>=7&&p.x<=W-7&&p.y>=12&&p.y<=H-12);
    for(const p of spots){
      if(picked.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<r0*.32))continue;
      p.side=p.x>=cx?1:-1;
      if(picked.filter(q=>q.side===p.side).length>=2)continue;
      picked.push(p);
    }
    for(const side of [-1,1]){
      const same=picked.filter(p=>p.side===side).sort((a,b)=>a.y-b.y);
      same.forEach(({c,x,y},i)=>{
        const hot=c===focus;
        const btn=node('button','beacon'+(hot?' hot':''));
        const time=node('time');
        btn.append(node('strong','',cityName(c)),time);
        btn.onclick=()=>selectCity(c);
        markTime(btn,time,event,c);layer.append(btn);
        const w=btn.offsetWidth,h=btn.offsetHeight;
        const reach=Math.min(R*(small?.85:.975),W*.5-w*.65);
        const l=clamp(side>0?cx+reach:cx-reach-w,4,W-w-4);
        const y0=same.length>1?(i?Math.max(.6*H,y+15):Math.min(.35*H,y-25)):y-18;
        const top=clamp(y0,Math.max(.09*H,small?43:Math.min(92,H*.19))+h/2,H*.89-h/2);
        btn.style.left=l+'px';btn.style.top=(top-h/2)+'px';
        tags.push({c,time,side,x:side===1?l:l+w,y:top,btn});
      });
    }
  }
  function pins(t,alpha){
    g.save();g.globalAlpha=alpha;
    for(const tag of tags){
      const {side,x,y,c,btn}=tag,p=project(c);
      const hidden=p.z<0;
      if(btn.hidden!==hidden)btn.hidden=hidden;
      if(hidden)continue;
      g.strokeStyle=focus===c?'#83ecff':'#98cfffaa';g.lineWidth=.95;
      const dx=x-p.x,dy=y-p.y;
      g.beginPath();g.moveTo(p.x,p.y);
      const d=Math.min(Math.abs(dx)*.8,Math.abs(dy));
      g.lineTo(p.x+d*side,y);g.lineTo(x,y);g.stroke();
      if(c!==focus){
        circle(p.x,p.y,7,'#238bff37','#94eaff88');circle(p.x,p.y,3.3,'white','#2794ff',1.2);
      }
    }
    if(focus.lon!=null){
      const p=project(focus);
      if(p.z>0){
        glow(p.x,p.y,27,[[0,'#bcfaff'],[.3,'#00d2ff9a'],[1,'#0085ff00']]);
        const u=t*.54%1;
        circle(p.x,p.y,8+28*u,null,'rgba(119,239,255,'+(1-u)+')',1.35);
        circle(p.x,p.y,10,'#008bff95','#8efbff');circle(p.x,p.y,4.6,'white');
      }
    }
    g.restore();
  }
  function wake(){
    if(active&&inView&&!document.hidden&&W&&H&&!frame)frame=requestAnimationFrame(render);
  }
  function render(now){
    frame=0;
    if(!active||!inView||document.hidden||!W||!H)return;
    if(!ready)return;
    const reduced=tour?paused:!enabled;
    if(!reduced&&now-prev<1000/(transition||drag?52:30)-1){wake();return}
    const dt=Math.min(90,now-prev);prev=now;
    if(!reduced)elapsed+=dt*.001;
    if(tour&&!paused){
      travel+=dt;
      if(travel>=9200)next(1);
      $('#progress').style.transform='scaleX('+(travel/9200)+')';
    }
    let scale=1,reveal=1,introProgress=1;
    if(transition){
      const m=transition;
      if(m.first)m.at=start;
      const u=reduced?1:clamp((now-m.at)/m.length,0,1);
      const f=m.first?ease(u):u*u*(3-2*u);
      lon=m.from+m.delta*f;lat=m.tilt+(m.to-m.tilt)*f;
      if(m.first)introProgress=u;
      scale=m.first?1+.72*(1-f):1-.145*sin(Math.PI*u);
      reveal=m.first?clamp((u-.2)*1.7,0,1):Math.abs(2*u-1);
      if(u>=1)transition=null;
    }else if(!free&&!reduced&&!drag){
      const home=center(focus).lon;
      lon+=wrap(home+sin(elapsed*.225)*(tour?10:4)-lon)*Math.min(1,dt/1600);
    }
    sl=sin(lon*rad);cl=cos(lon*rad);sp=sin(lat*rad);cp=cos(lat*rad);R=r0*scale*zoom;
    g.clearRect(0,0,W,H);
    sphere(elapsed);
    if(introProgress<1)arrival(introProgress);
    if(reveal>0)connections(elapsed,reveal);
    orbit(elapsed,true);
    if((!transition||introProgress>.72&&introProgress<1)&&!tags.length&&!tour&&!drag)labels();
    pins(elapsed,reveal);
    if(!reduced||tour&&!paused)wake();
  }
  function locate(e){
    const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    if(Math.hypot(x-cx,y-cy)>R+6)return;
    let nearest,dist=Math.max(20,R*.172);
    for(const c of cities){
      const p=project(c);
      if(p.z<0)continue;
      const d=Math.hypot(p.x-x,p.y-y);
      if(d<dist){nearest=c;dist=d}
    }
    if(nearest)return {c:nearest,x,y};
  }
  canvas.onpointerdown=e=>{
    if(tour||!ready||!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,lon,lat};
    tip.hidden=true;
  };
  canvas.onpointermove=e=>{
    if(tour||!ready)return;
    if(drag&&e.isPrimary){
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(x,y)>5){
        drag.moved=true;transition=null;free=true;clearLabels();
      }
      if(drag.moved){
        lon=drag.lon-x*66/R;lat=clamp(drag.lat+y*58/R,-79,79);wake();
      }
      return;
    }
    if(e.pointerType!=='mouse')return;
    const point=locate(e);tip.hidden=!point;
    if(!point)return;
    const {c,x,y}=point;
    tip.textContent=cityName(c)+' · '+mapTitle(event)+' '+resetText(event,c.zone);
    tip.style.left=clamp(x+12,0,W-tip.offsetWidth)+'px';tip.style.top=Math.max(0,y-35)+'px';
  };
  canvas.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    const picked=!drag.moved&&locate(e);drag=null;
    if(picked)selectCity(picked.c);
    wake();
  };
  canvas.onpointercancel=()=>{drag=null;wake()};
  canvas.onpointerleave=()=>{tip.hidden=true};
  function scale(n){
    zoom=clamp(n,1,2.2);
    $('#zoomOut').disabled=zoom<=1;$('#zoomIn').disabled=zoom>=2.2;
    clearLabels();wake();
  }
  function updateClock(){
    if(!tour)return;
    const stamp=resetStamp(event,focus.zone);
    $('#place').textContent=en?focus.en:focus.name+'　'+focus.en.toUpperCase();
    const sunny=event?.replay?daylight(Date.parse(event.at),focus):null;
    $('#tourLabel').textContent=mapTitle(event)+(sunny===null?'':sunny?t(' · Daylight',' · 白天'):t(' · Night',' · 夜晚'));
    $('#tourTime').textContent=stamp.time;
    $('#tourDate').textContent=[stamp.date,offsetLabel(focus.zone,event?.at)].filter(Boolean).join('　');
  }
  function next(delta){
    travel=0;stop=(stop+delta+stops.length)%stops.length;
    setFocus(stops[stop]);
    $('#progress').style.transform='scaleX(0)';
  }
  function hold(value){
    paused=value;
    $('#hold').innerHTML=icon(paused?'play':'pause');
    $('#hold').setAttribute('aria-label',paused?t("Resume tour",'继续巡航'):t("Pause tour",'暂停巡航'));
    wake();
  }
  function run(on){
    if(on===tour)return;
    tour=on;map.classList.toggle('touring',on);hud.hidden=!on;
    if(on){
      restoreFull=map.classList.contains('full');
      expand(true);scale(1);hold(false);
      stop=stops.indexOf(focus);
      next(1);
      $('#endTour').focus({preventScroll:true});
    }else{
      expand(restoreFull);setFocus(current);$('#tour').focus({preventScroll:true});
    }
    size();
  }
  $('#tour').onclick=()=>run(true);
  $('#endTour').onclick=()=>run(false);
  $('#hold').onclick=()=>hold(!paused);
  $('#backCity').onclick=()=>next(-1);$('#nextCity').onclick=()=>next(1);
  $('#choose').onclick=()=>{const c=focus;run(false);selectCity(c)};
  document.addEventListener('keydown',e=>{
    if(!tour)return;
    if(e.key==='Escape'){run(false);e.stopImmediatePropagation()}
    if(e.key==='ArrowLeft')next(-1);
    if(e.key==='ArrowRight')next(1);
  },true);
  new ResizeObserver(size).observe(orb);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;wake()}).observe(orb);
  document.addEventListener('visibilitychange',()=>{prev=performance.now();wake()});
  motion.addEventListener('change',()=>{
    if(motion.matches&&tour)hold(true);
    enabled=read('tibo:motion',!motion.matches);motionSwitch();wake();
  });
  setFocus(current,true);
  size();scale(1);
  $('#tour').disabled=!stops.length;
  return {
    art,
    schedule(next){
      event=next;tip.hidden=true;clearLabels();updateClock();wake();
    },
    tick(){updateClock();wake()},
    scale(step){scale(zoom+step*.4)},
    active(value){active=value;if(value){size();scale(1);setFocus(current)}},
    change(c){current=c;if(active){setFocus(c);scale(1)}}
  };
}
