import {cityName,t,en} from './language.js';
import {dayKey,hm,icon,node,offsetLabel} from './ui.js';
import {daylight} from './sun.js';

const PACIFIC='America/Los_Angeles';
const HOST='https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site/';
export function postcardData(event,city,now=Date.now()){
  const instant=Date.parse(event?.verifiedAt);
  if(event?.source!=='mirror'||!/^x-\d{18,19}$/.test(event.id)||!(instant<=now))return;
  const local=zone=>({date:dayKey(instant,zone),time:hm(instant,zone),offset:offsetLabel(zone,instant)});
  const pacific=city.zone===PACIFIC;
  return {
    instant,url:HOST+'#replay-'+event.id.slice(2),filename:'tibo-reset-'+event.id.slice(2)+'.png',
    here:local(city.zone),reference:local(pacific?'UTC':PACIFIC),referenceZone:pacific?'UTC':PACIFIC,
    sunlit:daylight(instant,city)
  };
}

// A single, fixed observation drives both the globe lighting and both clocks.
// The globe shares its existing texture cache with this one-off render.
export function paint(canvas,model,city,dateString,earth){
  const {instant,here,reference,referenceZone,sunlit}=model;
  const g=canvas.getContext('2d'),white='#f4f9ff',mint='#71ffdd',blue='#a2ccff';
  function label(text,y,size,weight=550,color=white,x=540,align='center',width=952){
    g.fillStyle=color;g.textAlign=align;
    g.font=weight+' '+size+'px Inter, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    g.fillText(text,x,y,width);
  }
  function dot(x,y,r,color,stroke=0){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);
    if(stroke){g.strokeStyle=color;g.lineWidth=stroke;g.stroke()}
    else{g.fillStyle=color;g.fill()}
  }
  const sky=g.createLinearGradient(0,0,0,1100);
  sky.addColorStop(0,'#040a19');sky.addColorStop(.52,'#092655');sky.addColorStop(1,'#02091b');
  g.fillStyle=sky;g.fillRect(0,0,1080,1350);
  let seed=instant%2147483647;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<570;i++)dot(random()*1080,random()*960,random()*2.1,'rgba(210,235,255,'+(.16+random()*.62)+')');
  const cx=540,cy=1045,r=508;
  const haze=g.createRadialGradient(cx,cy,r*.8,cx,cy,r+330);
  haze.addColorStop(0,'#165fff00');haze.addColorStop(.22,'#2bc5ffab');
  haze.addColorStop(.35,'#1f75ff88');haze.addColorStop(1,'#0055ff00');
  g.fillStyle=haze;g.fillRect(0,0,1080,1350);
  const located=sunlit!==null;
  if(earth){
    const tilt=((located?city.lat:30)-28)*Math.PI/180;
    earth(g,cx,cy,r,located?city.lon:0,tilt,1016,instant);
    g.shadowBlur=25;g.shadowColor='#3ba3ff';
    dot(cx,cy,r,'#96eaff',3);g.shadowBlur=0;
    dot(cx,cy,r+29,'#86caff77',1.5);
    if(located){
      const y=cy-r*Math.sin(28*Math.PI/180);
      g.shadowColor='#00d4ff';g.shadowBlur=40;
      dot(cx,y,56,'#46c9ff40');dot(cx,y,56,'#96eaff99',2);
      dot(cx,y,30,'#8fffee',3);dot(cx,y,13,white);g.shadowBlur=0;
    }
  }else{
    for(let i=0;i<7;i++)dot(cx,cy,r-i*28,'#8cdbff77',2);
  }
  const fade=g.createLinearGradient(0,840,0,1120);
  fade.addColorStop(0,'#040a1900');fade.addColorStop(.88,'#040a19f7');fade.addColorStop(1,'#040a19');
  g.fillStyle=fade;g.fillRect(0,840,1080,510);
  // Brand, observed status and the local timestamp are readable in a chat thumbnail.
  dot(87,85,28,'#54bfff',6);
  g.beginPath();g.moveTo(87,69);g.lineTo(87,85);g.lineTo(98,93);
  g.lineWidth=5;g.lineCap='round';g.strokeStyle=white;g.stroke();
  label('Tibo Reset',99,42,670,white,134,'left');
  const status=t('Codex reset observed','已观测到 Codex 重置');
  label(status,97,34,550,mint,1018,'right',600);
  dot(1018-g.measureText(status).width-24,85,8,mint);
  label(cityName(city),217,76,610,white);
  label(here.time,397,202,660);
  label(dateString(here.date,true)+'   /   '+here.offset,469,40,500,blue);
  if(located)label(sunlit?t('DAYLIGHT','白天'):t('NIGHT','夜晚'),936,30,650,white);
  const compare=referenceZone==='UTC'?'UTC':t('Pacific time','美西时间');
  label(compare+(referenceZone==='UTC'?'':'   ·   '+reference.offset),1019,36,550,mint);
  label(dateString(reference.date,true)+'   /   '+reference.time,1109,64,620);
  g.fillStyle='#284465';g.fillRect(68,1158,944,2);
  label(t('Timing can vary by account.','各账户实际到账时间可能不同。'),1226,36,500);
  label(t('Data from codex-reset.com','数据来自 codex-reset.com')+(earth?t('   ·   Earth imagery by NASA','   ·   地球影像来自 NASA'):''),1290,30,470,blue);
}

export async function showPostcard({event,city,dateString,open,button,art}){
  const model=postcardData(event,city);
  if(!model)return;
  const box=open(t('Reset postcard','重置明信片'));
  const panel=node('section','postcard'),controls=node('div','postcardTools');
  const note=node('p','postcardNote',t('Drawing the globe…','正在绘制地球…'));
  note.setAttribute('role','status');
  const input=node('input');input.readOnly=true;input.value=model.url;input.hidden=true;
  input.setAttribute('aria-label',t('Replay link','回放链接'));
  const copy=button(t('Copy replay link','复制回放链接'),async()=>{
    try{
      await navigator.clipboard.writeText(model.url);
      copy.textContent=t('Link copied','链接已复制');
    }catch{
      input.hidden=false;input.focus();input.select();
      note.textContent=t('Select and copy this public link.','请选择并复制此公开链接。');
    }
  },'cardLink');
  copy.insertAdjacentHTML('afterbegin',icon('chain'));
  controls.append(copy);panel.append(controls,input,note);box.append(panel);
  try{
    const [earth]=await Promise.all([art,document.fonts?.ready]);
    if(!panel.isConnected||!box.closest('dialog')?.open)return;
    const canvas=node('canvas');canvas.width=1080;canvas.height=1350;
    paint(canvas,model,city,dateString,earth);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('PNG unavailable');
    if(!panel.isConnected||!box.closest('dialog')?.open)return;
    const url=URL.createObjectURL(blob),image=node('img');
    image.src=url;image.width=1080;image.height=1350;
    const {here,reference,referenceZone}=model;
    image.alt=t('Codex reset observed','观测到 Codex 重置')+' · '+cityName(city)+' '+here.date+' '+here.time+
      ' · '+(referenceZone==='UTC'?'UTC':t('Pacific','美西'))+' '+reference.date+' '+reference.time;
    const download=node('a','cardSave',t('Save PNG','保存图片'));
    download.href=url;download.download=model.filename;
    controls.prepend(download);panel.prepend(image);
    const dialog=box.closest('dialog');
    dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);panel.remove()},{once:true});
    if(input.hidden)note.textContent=t('The image shows your selected city. The link shares only the reset.','图片中会显示所选城市，链接仅包含重置记录。');
    if(navigator.canShare&&navigator.share&&typeof File==='function'){
      const files=[new File([blob],model.filename,{type:'image/png'})];
      if(navigator.canShare({files})){
        const send=button(t('Share image','分享图片'),async()=>{
          try{await navigator.share({files})}
          catch(error){
            if(error.name!=='AbortError')note.textContent=t('Save the image to share it from your photos.','请保存图片后从相册分享。');
          }
        },'cardSend');
        controls.prepend(send);
      }
    }
  }catch{
    note.textContent=t('Image unavailable. You can still copy the replay link.','暂时无法生成图片，仍可复制回放链接。');
  }
}
