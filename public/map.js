import {en,t,cityName} from './language.js';
import { $, node, icon, dayKey, hm } from './ui.js';
import { markTime, resetText, mapTitle, replayEvent } from './reset.js';

import {mountGlobe} from './globe.js';

// One geographic transform is shared by the land, markers and hit testing.
export function mountMap(land, cities, selectCity, current, event, history, details) {
  let spherical=true;
  const panel=$('#map'), canvas=$('#earth'), layer=$('#points'), hint=$('#hoverCity');
  const base=document.createElement('canvas'), ink=base.getContext('2d'), ctx=canvas.getContext('2d');
  const path=new Path2D();
  for(const ring of land) {
    ring.forEach(([x,y],i)=>i ? path.lineTo(x,y) : path.moveTo(x,y));
    path.closePath();
  }
  const mask=document.createElement('canvas');
  mask.width=1440;mask.height=720;
  const mc=mask.getContext('2d');
  mc.setTransform(4,0,0,-4,720,360);mc.fill(path,'evenodd');
  const pixels=mc.getImageData(0,0,1440,720).data;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const city = name => cities.find(c=>c.name===name);
  const home=city('旧金山') || city('洛杉矶');
  let W,H,dpr,sx,sy,mx,my,zoom=1,panX=0,panY=0,drag,frame,visible=true,labels=[],routes=[];
  const project = ({lon,lat})=>[mx+lon*sx,my-lat*sy];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function size(){
    W=canvas.clientWidth; H=canvas.clientHeight;
    if(!W||!H) return;
    dpr=Math.min(2.5,Math.max(1.5,devicePixelRatio||1));
    for(const c of [canvas,base]) { c.width=Math.round(W*dpr); c.height=Math.round(H*dpr); }
    for(const context of [ink,ctx]) context.setTransform(dpr,0,0,dpr,0,0);
    paint();
  }
  function paint(){
    if(spherical||!W||!H)return;
    const w=Math.min(W,H*2.3), h=Math.min(H,w*.54);
    sx=w/372*zoom; sy=h/156*zoom;
    panX=clamp(panX,-Math.max(0,(w*zoom-W)/2),Math.max(0,(w*zoom-W)/2));
    panY=clamp(panY,-Math.max(0,(h*zoom-H)/2),Math.max(0,(h*zoom-H)/2));
    mx=W*.5+panX; my=H*.5+panY+sy*11;
    ink.clearRect(0,0,W,H);
    ink.lineWidth=.7;
    for(let lon=-180;lon<=180;lon+=30){
      const x=mx+lon*sx;
      ink.strokeStyle='rgba(88,145,229,.115)';
      ink.beginPath();ink.moveTo(x,my-86*sy);ink.lineTo(x,my+65*sy);ink.stroke();
    }
    for(let lat=-60;lat<=80;lat+=20){
      const y=my-lat*sy;
      ink.strokeStyle=lat===0?'rgba(90,158,254,.22)':'rgba(88,145,229,.11)';
      ink.beginPath();ink.moveTo(mx-180*sx,y);ink.lineTo(mx+180*sx,y);ink.stroke();
    }
    ink.save();
    ink.translate(mx,my);ink.scale(sx,-sy);
    ink.fillStyle='#0e214694';ink.fill(path,'evenodd');
    ink.strokeStyle='#305da694';ink.lineWidth=.55/sx;ink.stroke(path);
    // Sample the land mask in screen space for even, round LED dots.
    ink.resetTransform();
    const step=clamp(w/188,2.3,4.6)*Math.pow(zoom,.28);
    const rows=Array.from({length:16},()=>new Path2D());
    const light=current.lon!=null?project(current):[W/2,H/2];
    for(let y=my%step;y<H;y+=step) for(let x=mx%step;x<W;x+=step){
      const lon=(x-mx)/sx, lat=(my-y)/sy;
      const row=Math.floor(360-lat*4),col=Math.floor(720+lon*4);
      if(lat< -59||row<0||col<0||col>=1440||pixels[4*(row*1440+col)+3]<120) continue;
      const noise=Math.sin(Math.round(lon*4)*35.1+Math.round(lat*3)*6.22);
      const glow=Math.exp(-Math.hypot(x-light[0],y-light[1])/(w*.155));
      const t=clamp(Math.floor(6+noise*1.8+Math.sin(lon*.066+lat*.052)*2.7+glow*8),0,15);
      rows[t].moveTo(x+step*.317,y);rows[t].arc(x,y,step*.317,0,2*Math.PI);
    }
    ink.restore();
    rows.forEach((dots,i)=>{ink.fillStyle=`rgb(${28+i*3} ${65+i*7} ${140+i*8})`;ink.fill(dots)});
    markers(); redraw();
    $('#zoomIn').disabled=zoom>=4;$('#zoomOut').disabled=zoom<=1;
    canvas.style.cursor=zoom>1?'grab':'crosshair';
  }
  function markers(){
    layer.replaceChildren();labels=[];routes=[];
    const small=W<540;
    const names=small?['旧金山','伦敦','悉尼','北京']:['旧金山','伦敦','悉尼','北京','圣保罗','迪拜','纽约','东京'];
    const anchors=[current,...names.map(city)].filter(c=>c&&c.lon!=null);
    const positions=[];
    for(const c of [ ...new Set(anchors) ]){
      const [x,y]=project(c), selected=c===current;
      if(x<0||y<0||x>W||y>H) continue;
      if(positions.some(pt=>Math.hypot(pt.x-x,pt.y-y)<(small?44:40))) continue;
      const west=x>W*.82, north=c===home||c.name==='伦敦'||c.name==='北京'||selected;
      const b=node('button','marker'+(selected?' chosen':'')+(c===home?' origin':''));
      b.style.left=x+'px';b.style.top=y+'px';
      b.dataset.city=c.name;
      const tag=node('span','tag'), name=node('strong','',cityName(c)),time=node('time');
      markTime(b,time,event,c);
      tag.append(name,time); b.append(tag); layer.append(b);
      const tw=tag.offsetWidth, th=tag.offsetHeight, gap=selected?16:12;
      const options=[[x-tw/2,y-th-gap],[x-tw/2,y+gap],[x+gap,y-th/2],[x-tw-gap,y-th/2]];
      const test = north?[0,1,west?3:2,west?2:3]:[1,0,west?3:2,west?2:3];
      let placed=false;
      for(const i of test){
        const l=clamp(options[i][0],2,W-tw-3),t=options[i][1];
        if(t<0||t+th>H||positions.some(p=> (p.l<l+tw+5&&p.r>l-5&&p.t<t+th+5&&p.b>t-5)||
          (p.x>l-9&&p.x<l+tw+9&&p.y>t-9&&p.y<t+th+9)||(x>p.l-6&&x<p.r+6&&y>p.t-6&&y<p.b+6))) continue;
        tag.style.left=(l-x+16)+'px';tag.style.top=(t-y+16)+'px';
        positions.push({l,r:l+tw,t,b:t+th,x,y});placed=true;break;
      }
      if(!placed){b.remove();continue;}
      labels.push([time,c]);b.onclick=()=>selectCity(c);
    }
    if(!home) return;
    const connections=[[home,city('伦敦')],[home,city('圣保罗')],[city('伦敦'),city('迪拜')],[city('伦敦'),city('北京')],[city('北京'),city('悉尼')]];
    if(current.lon!=null&&current!==home) connections.push([home,current]);
    for(const [from,to] of connections){
      if(!from||!to||from===to)continue;
      const [x,y]=project(from),[a,b]=project(to);
      const rise=Math.min(wideRise(x,a),Math.min(y,b)+H*.04);
      const top=Math.min(y,b)-rise;
      const curve=t=>[x+(a-x)*t,y*(1-t)**2+2*top*t*(1-t)+b*t*t];
      const hot=to===current;
      ink.beginPath();ink.moveTo(x,y);ink.quadraticCurveTo((x+a)/2,top,a,b);
      ink.lineWidth=hot?1.35:.85;ink.strokeStyle=hot?'#68caffc9':'#689dff80';ink.stroke();
      routes.push({curve,hot});
    }
  }
  function wideRise(x,a){return Math.abs(a-x)*.24+H*.045}
  function tick(){for(const [el,c] of labels)markTime(el.closest('button'),el,event,c)}
  function redraw(){
    cancelAnimationFrame(frame); if(spherical||!W||!H)return;
    ctx.clearRect(0,0,W,H);ctx.drawImage(base,0,0,W,H);
    if(!visible||motion.matches) return;
    const t=performance.now()/1000;
    routes.forEach(({curve,hot},i)=>{
      const p=(t/(5.2+i*.65)+i*.38)%1;
      ctx.save();
      for(let k=0;k<18;k++){
        const u=p-k/300;if(u<=0)break;
        const [x,y]=curve(u);
        ctx.beginPath();ctx.arc(x,y,k===0?1.95:1,0,Math.PI*2);
        ctx.globalAlpha=(1-k/18)*(hot?1:.8);
        ctx.fillStyle=k===0?'#fff':'#68cbff';
        if(!k){ctx.shadowBlur=9;ctx.shadowColor='#47b4ff'}
        ctx.fill();ctx.shadowBlur=0;
      }
      ctx.restore();
    });
    frame=requestAnimationFrame(redraw);
  }
  function locate(e){
    const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    const lon=(x-mx)/sx,lat=(my-y)/sy;
    let d=Infinity,found;
    for(const c of cities){
      const dx=Math.abs(lon-c.lon);
      const distance=Math.hypot(Math.min(dx,360-dx)*Math.cos(lat*Math.PI/180),lat-c.lat);
      if(distance<d){found=c;d=distance}
    }
    if(d>22||Math.abs(lat)>87||Math.abs(lon)>183) return;
    return {c:found,x,y};
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,panX,panY};hint.hidden=true;
  };
  canvas.onpointermove=e=>{
    if(drag){
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(Math.hypot(x,y)>6)drag.moved=true;
      if(drag.moved&&zoom>1){panX=drag.panX+x;panY=drag.panY+y;paint()}
      return;
    }
    if(e.pointerType!=='mouse')return;
    const point=locate(e);hint.hidden=!point;
    if(!point)return;
    const {c,x,y}=point;
    hint.textContent=cityName(c)+' · '+mapTitle(event)+' '+resetText(event,c.zone);
    hint.style.left=clamp(x+16,0,W-hint.offsetWidth)+'px';hint.style.top=Math.max(0,y-38)+'px';
  };
  canvas.onpointerup=e=>{
    const point=locate(e);
    if(drag && !drag.moved && point) selectCity(point.c);
    drag=null;
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onpointerleave=()=>{hint.hidden=true};
  function scale(z){
    zoom=clamp(z,1,4);
    panX=current.lon==null?0:-current.lon*sx;
    panY=current.lat==null?0:(current.lat-11)*sy;
    canvas.style.touchAction=zoom===1?'pan-y':'none';paint();
  }
  let selected=null,next=event;
  const historyButton=$('#replay');
  function caption(){
    const i=selected?history.findIndex(e=>e.id===selected):-1;
    const replaying=i>=0;
    panel.classList.toggle('replaying',replaying);
    if(location.hash.startsWith('#replay-')){
      const hash=replaying?'#replay-'+selected.slice(2):'';
      if((replaying||event?.replay)&&location.hash!==hash)window.history.replaceState(null,'',location.pathname+location.search+hash);
    }
    $('#rewind').hidden=!replaying;
    $('#mapKey').hidden=replaying;
    historyButton.hidden=!history.length;
    historyButton.textContent=t('Replay','回放');
    $('#mapKey span').textContent=mapTitle(event);
    panel.classList.toggle('pending-reset',!event);
    if(!replaying)return;
    const date=dayKey(event.at,current.zone).slice(5).replace('-','/');
    $('#replayTime').textContent=t('Replay','回放')+'  ·  '+date+' '+hm(event.at,current.zone);
    $('#replayTime').title=t('Observation details','观测详情')+' · '+cityName(current)+' · '+event.at;
    $('#olderReset').disabled=i===0;
    $('#newerReset').disabled=i===history.length-1;
  }
  caption();
  const globe=mountGlobe(path,cities,selectCity,current,expand,event);
  function showEvent(){
    const recorded=selected&&history.find(e=>e.id===selected);
    if(!recorded)selected=null;
    const shown=recorded?replayEvent(recorded):next;
    if((event===shown||recorded&&event?.replay&&event.id===recorded.id&&event.at===shown.at)
        &&$('#mapKey span').textContent===mapTitle(shown)){caption();return}
    event=shown;hint.hidden=true;caption();globe.schedule(event);
    if(!spherical)paint();
  }
  function replay(item=history.at(-1)){
    if(!item||!history.some(e=>e.id===item.id))return false;
    if(!spherical)$('#mode').click();
    selected=item.id;showEvent();return true;
  }
  function step(delta){
    const index=history.findIndex(e=>e.id===selected);
    const item=history[index+delta];
    if(item&&index!==-1){selected=item.id;showEvent()}
  }
  function exit(){
    if(location.hash.startsWith('#replay-'))window.history.replaceState(null,'',location.pathname+location.search);
    selected=null;showEvent();historyButton.focus({preventScroll:true});
  }
  historyButton.onclick=()=>{if(replay())$('#replayTime').focus({preventScroll:true})};
  $('#olderReset').onclick=()=>step(-1);
  $('#newerReset').onclick=()=>step(1);
  $('#replayTime').onclick=()=>{
    const item=history.find(e=>e.id===selected);
    if(item)details(item);
  };
  $('#exitReplay').onclick=exit;
  $('#rewind').onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();step(e.key==='ArrowRight'?1:-1);
    }
  };
  $('#zoomIn').onclick=()=>spherical?globe.scale(1):scale(zoom+1);
  $('#zoomOut').onclick=()=>spherical?globe.scale(-1):scale(zoom-1);
  $('#mode').onclick=()=>{
    spherical=!spherical;
    $('.mapArea').hidden=spherical;$('#orb').hidden=!spherical;
    $('#tour').hidden=!spherical;
    const btn=$('#mode'),name=spherical?t("Flat map",'平面地图'):t("Globe",'3D 地球');
    btn.innerHTML=icon(spherical?'map':'globe')+'<span>'+name+'</span>';
    btn.setAttribute('aria-label',name);
    hint.hidden=true;globe.active(spherical);
    if(!spherical){zoom=1;size()}
  };
  function expand(open){
    panel.classList.toggle('full',open);document.body.classList.toggle('expanded',open);
    const btn=$('#expand');btn.innerHTML=icon(open?'collapse':'expand');
    btn.title=open?t("Collapse map",'收起地图'):t("Expand map",'展开地图');btn.setAttribute('aria-label',btn.title);
    size();
  }
  $('#expand').onclick=()=>expand(!panel.classList.contains('full'));
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||$('#modal').open||panel.classList.contains('touring'))return;if(panel.classList.contains('full'))expand(false);else if(selected)exit()});
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;redraw()}).observe(canvas);
  motion.addEventListener('change',redraw);
  size();
  return {
    replay,
    art:globe.art,
    shown:()=>event,
    schedule(upcoming,observed){
      next=upcoming;history=observed;showEvent();
    },
    tick(){spherical?globe.tick():tick()},
    change(c){
      current=c;hint.hidden=true;globe.change(c);caption();
      if(!spherical)scale(1);
      if(panel.classList.contains('full'))expand(false);
    }
  };
}
