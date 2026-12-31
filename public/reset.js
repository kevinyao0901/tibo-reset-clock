import {daylight} from './sun.js';
import {en,t,cityName} from './language.js';
import { dayKey, parts } from './ui.js';

const PACIFIC='America/Los_Angeles';

// Keep a date-only announcement in its original time zone. It cannot be
// translated to one unambiguous local calendar date without an instant.
export function upcoming(events,nowMs=Date.now()){
  const today=dayKey(nowMs,PACIFIC);
  let vague,exact,newest;
  for(const event of events){
    if(event.source==='mirror'&&event.postedAt&&(!newest||Date.parse(event.postedAt)>Date.parse(newest.postedAt)))newest=event;
    if(event.verifiedAt||event.type==='confirmed')continue;
    if(event.type==='day'){
      if(event.date>=today&&(!vague||event.date<vague.date))vague=event;
    }else if(Date.parse(event.at)>nowMs&&(!exact||Date.parse(event.at)<Date.parse(exact.at)))exact=event;
  }
  // Crossing a deadline says nothing about completion. Retain only the most
  // recent Tibo announcement, so a later confirmation cannot revive older posts.
  if(newest&&!newest.verifiedAt&&newest.type==='deadline'&&Date.parse(newest.at)<=nowMs)return newest;
  if(vague&&(!exact||vague.date<dayKey(exact.at,PACIFIC)))return vague;
  return exact;
}

export function awaiting(event,now=Date.now()){
  return !!event?.at&&event.type==='deadline'&&!event.verifiedAt&&Date.parse(event.at)<=now;
}

export function mapTitle(event){
  if(event?.replay)return t("Observation replay",'观测回放');
  if(event?.source==='manual')return t("Next reset · Personal",'下次重置 · 个人记录');
  return awaiting(event)?t("Reset · Pending",'本次重置 · 待确认'):t("Next reset",'下次重置');
}

export function resetStamp(event,zone){
  if(!event)return {date:'',time:t("No ETA",'待预告')};
  if(event.type==='day')return {date:event.date.slice(5).replace('-','/')+' PT',time:t("Time TBD",'时间待定')};
  const p=parts(event.at,zone);
  const suffix=event.precision==='before'?t(" deadline",' 前'):event.precision==='around'?t(" approx.",' 左右'):'';
  return {date:p.month+'/'+p.day,time:p.hour+':'+p.minute+suffix};
}

export function resetText(event,zone){
  const {date,time}=resetStamp(event,zone);
  return [date,time].filter(Boolean).join(' ');
}

export function markTime(btn,element,event,city){
  const stamp=resetStamp(event,city.zone);
  element.textContent=[stamp.date,stamp.time].filter(Boolean).join(' ');
  if(event?.at)element.dateTime=event.at;else element.removeAttribute('datetime');
  const light=event?.replay?daylight(Date.parse(event.at),city):null;
  if(light!==null)btn.dataset.light=light?'day':'night';
  else delete btn.dataset.light;
  const caption=mapTitle(event)+(light===null?'':light?t(' · Daylight',' · 白天'):t(' · Night',' · 夜晚'));
  btn.setAttribute('aria-label',cityName(city)+' · '+caption+' '+element.textContent);
  btn.title=cityName(city)+' · '+caption+' '+element.textContent;
}

export function recordedResets(events,now=Date.now()){
  const seen=new Set();
  return events.filter(e=>{
    if(e.source!=='mirror'||seen.has(e.id)||!(Date.parse(e.verifiedAt)<=now))return false;
    seen.add(e.id);
    return true;
  }).sort((a,b)=>Date.parse(a.verifiedAt)-Date.parse(b.verifiedAt));
}

export function replayEvent(e){
  if(e?.source!=='mirror'||!Number.isFinite(Date.parse(e.verifiedAt)))return;
  return {...e,type:'confirmed',at:e.verifiedAt,precision:'observed',replay:true};
}

export function replayId(hash){
  const match=/^#replay-(\d{18,19})$/.exec(hash);
  return match?'x-'+match[1]:null;
}
