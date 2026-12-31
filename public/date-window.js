import {t,cityName} from './language.js';
import {dayKey,hm,node,offsetLabel,toInstant} from './ui.js';

const PACIFIC='America/Los_Angeles';
const MINUTE=60000;

// Treat the civil date as two local midnights. DST days are not necessarily 24h.
export function pacificBounds(key){
  const nominal=Date.parse(key);
  if(!Number.isFinite(nominal)||new Date(nominal).toISOString().slice(0,10)!==key)return null;
  const tomorrow=new Date(nominal+86400000).toISOString().slice(0,10);
  const start=Date.parse(toInstant(key+'T00:00',PACIFIC));
  const end=Date.parse(toInstant(tomorrow+'T00:00',PACIFIC));
  return Number.isFinite(start)&&end>start?{start,end}:null;
}

export function localSpan(bounds,zone,formatDate){
  const stamp=at=>formatDate(dayKey(at,zone))+' '+hm(at,zone);
  return stamp(bounds.start)+' – '+stamp(bounds.end-MINUTE);
}

export function dateExplorer(key,city,formatDate,now=Date.now()){
  const bounds=pacificBounds(key);
  if(!bounds)return null;
  const {start,end}=bounds;
  const card=node('section','dateExplorer');
  const heading=node('div','exploreHeading');
  heading.append(node('strong','',t('Compare clocks','对照当地时间')),
    node('small','',t('Pacific date · ','美西日期 · ')+formatDate(key)));
  const cities=[{zone:PACIFIC,label:t('Pacific','美西')},{zone:city.zone,label:cityName(city)},
    {zone:'Asia/Tokyo',label:t('Tokyo','东京')},{zone:'Europe/London',label:t('London','伦敦')}];
  const rows=node('div','clockRows');
  const unique=cities.filter((c,i)=>cities.findIndex(item=>item.zone===c.zone)===i);
  const lines=unique.slice(0,3).map(({zone,label})=>{
    const row=node('div',zone===city.zone?'localClock':'');
    const name=node('span','',label),offset=node('small'),date=node('span'),time=node('strong');
    name.append(offset);row.append(name,date,time);rows.append(row);
    return {zone,label,offset,date,time};
  });
  const controls=node('div','clockControls');
  const slider=node('input');
  slider.type='range';slider.min=0;slider.max=(end-start)/MINUTE-1;slider.step=1;
  slider.setAttribute('aria-label',t('Compare times within this Pacific date','在这个美西日期内对照各地时刻'));
  const labels=node('div','clockEnds');
  labels.append(node('span','','00:00 PT'),node('span','','23:59 PT'));
  const instructions=node('p','',t('Slide to explore local times. The reset hour is unknown.',
    '滑动对照各地时间。重置时刻尚未公布。'));
  controls.append(slider,labels,instructions);
  const draw=()=>{
    const at=start+Number(slider.value)*MINUTE;
    const words=[];
    for(const {zone,label,offset,date,time} of lines){
      offset.textContent=offsetLabel(zone,at);
      date.textContent=formatDate(dayKey(at,zone));
      time.textContent=hm(at,zone);
      words.push(label+' '+date.textContent+' '+time.textContent+' '+offset.textContent);
    }
    slider.setAttribute('aria-valuetext',words.join(' · '));
    slider.style.setProperty('--fill',Number(slider.value)/Number(slider.max)*100+'%');
  };
  slider.value=now>=start&&now<end?Math.floor((now-start)/MINUTE):0;
  slider.oninput=draw;draw();
  card.append(heading,rows,controls);
  return card;
}
