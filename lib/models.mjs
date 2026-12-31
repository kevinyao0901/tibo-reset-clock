import {replay,resetDays} from './performance.mjs';
import {activePosts} from './signals.mjs';

const DAY=86400000,HOUR=3600000;
const day=t=>new Date(t).toISOString().slice(0,10);
const split='2026-11-01';
const firstTimed='2026-10-21'; // No day-only reset records from this point on.
export const historyKeys=['base','gap','rolling','decay','weekday'];
export const models=[...historyKeys,'mention','advance','instant','instantAdvance'];
const horizons=[24,48];
export const loss=(rows,k)=>rows.length?rows.reduce((s,r)=>s+(r[k]-r.y)**2,0)/rows.length:null;
const keyDay=s=>Date.parse(s)/DAY;

// Use only complete UTC days, even when the issue time is partway through a day.
function histories(days,through,hours,only){
  const yes=new Set(days.map(keyDay)),span=hours/24,first=keyDay(days[0]);
  const rows=replay(days,through,hours).filter(r=>!only||r.date===only);
  for(const row of rows){
    const t=keyDay(row.date);
    let recent=0,same=0,n=0,weighted=0,total=0;
    for(let i=t-span;i>=first;i--){
      const y=Number(yes.has(i)||span===2&&yes.has(i+1));
      const weight=2**(-(t-span-i)/21);
      weighted+=y*weight;total+=weight;
      if(t-span-i<30)recent+=y;
      if((t-i)%7===0){same+=y;n++}
    }
    row.gap=row.p;
    row.rolling=(recent+5*row.base)/(Math.min(30,t-span-first+1)+5);
    row.decay=weighted/total;
    row.weekday=(same+10*row.base)/(n+10);
  }
  return rows;
}

function historyPairs(days,through,only){
  const pairs=horizons.map(h=>histories(days,through,h,only));
  const short=new Map(pairs[0].map(r=>[r.date,r]));
  for(const r of pairs[1])for(const k of historyKeys)r[k]=Math.max(r[k],short.get(r.date)[k]);
  return pairs;
}

function choose(pairs){
  const validation=pairs.map((rows,i)=>{
    const prior=rows.filter(r=>Date.parse(r.date)+horizons[i]*HOUR<=Date.parse(split));
    const scores=Object.fromEntries(historyKeys.map(k=>[k,loss(prior,k)]));
    return {start:prior[0]?.date,end:prior.at(-1)?.date,n:prior.length,scores};
  });
  if(validation.some(v=>!v.n))throw new Error('Need earlier history for model selection');
  const total=k=>validation[0].scores[k]+validation[1].scores[k];
  const selected=historyKeys.reduce((a,b)=>total(a)<=total(b)?a:b);
  return {selected,validation};
}

const cueKeys=['mention','advance','instant','instantAdvance'];
function cuesAt(signals,t,verified){
  const {mention,advance}=activePosts(signals,t,false,verified);
  const fast=activePosts(signals,t,true,verified);
  return {mention:mention?.id,advance:advance?.id,instant:fast.mention?.id,instantAdvance:fast.advance?.id};
}

// Five pseudo-observations at the history forecast. With no resolved examples
// the new model is identical to its paired control.
function adjust(base,counts){
  return (5*base+counts.hits)/(5+counts.n);
}
function fit(rows,t,hours){
  const counts=Object.fromEntries(cueKeys.map(k=>[k,{hits:0,n:0}]));
  for(const r of rows){
    if(Date.parse(r.at)+hours*HOUR>t)continue;
    for(const k of cueKeys)if(r.cues[k]){counts[k].n++;counts[k].hits+=r.y}
  }
  return counts;
}

export function experiment({days,through,observations,posts}){
  const pairs=historyPairs(days,through);
  const {selected,validation}=choose(pairs);
  const measured=observations.map(Date.parse);
  const last=Math.min(Date.parse(through)+DAY,Date.parse(posts.last));
  const first=Math.max(Date.parse(firstTimed),Date.parse(posts.first)+36*HOUR);
  const unknown=days.filter(d=>d>=firstTimed&&!observations.some(s=>s.slice(0,10)===d));
  const results=[];
  for(const [i,hours] of horizons.entries()){
    const rows=[];
    for(const prior of pairs[i]){
      if(prior.date<firstTimed)continue;
      const t=Date.parse(prior.date)+9*HOUR,end=t+hours*HOUR;
      if(t<first||t>last||end>=Date.parse(through)+DAY)continue;
      if(unknown.some(d=>Date.parse(d)<=end&&Date.parse(d)+DAY>t))continue;
      const verified=Math.max(0,...measured.filter(x=>x<t));
      const cues=cuesAt(posts.signals,t,verified);
      const counts=fit(rows,t,hours);
      const row={at:new Date(t).toISOString(),cues,y:Number(measured.some(x=>x>t&&x<=end))};
      for(const k of historyKeys)row[k]=prior[k];
      for(const k of cueKeys){
        row[k]=cues[k]?adjust(prior[selected],counts[k]):prior[selected];
        if(i)row[k]=Math.max(row[k],results[0].rows.find(r=>r.at===row.at)?.[k]??0);
      }
      rows.push(row);
    }
    const test=rows.filter(r=>r.at>=split);
    const scores=Object.fromEntries(models.map(k=>[k,loss(test,k)]));
    const training=fit(rows,Date.parse(through)+DAY,hours);
    results.push({hours,rows:test,training,scores,validation:validation[i]});
  }
  return {results,selected,split};
}

// Freeze cue calibration at the archive boundary. Update reset history from
// the live mirror. Never infer an upcoming reset from a retrospectively tagged event.
export function predict(dataset,report,feed,now){
  const at=Date.parse(feed?.fetchedAt);
  if(!Array.isArray(feed?.signals)||feed.stale||!(at<=now&&now-at<=30*60000)||
    now<Date.parse(dataset.through)+DAY)return null;
  const signals=feed.signals.map(s=>({...s,seen:new Date(at).toISOString()}));
  const cue=activePosts(signals,now+1).mention;
  const more=resetDays(feed.events,feed.archive||[]).filter(d=>d>dataset.through&&d<day(now));
  const days=[...new Set([...dataset.days,...more])].sort();
  const pairs=historyPairs(days,day(now+DAY),day(now));
  const base=[],odds=[];
  for(const [i,rows] of pairs.entries()){
    base[i]=rows.find(r=>r.date===day(now))[report.selected];
    const p=cue?adjust(base[i],report.results[i].training.mention):base[i];
    odds[i]=Math.max(odds[0]??0,p);
  }
  return {at:new Date(now).toISOString(),model:report.selected,base,odds,post:cue?.id??null};
}

export function modelCsv(result,selected){
  const keys=['start_utc','hours','observed','selected_history',...models,'mention_post','advance_post','instant_post','instant_advance_post'];
  const lines=result.rows.map(r=>[r.at,result.hours,r.y,selected,...models.map(k=>r[k]),
    ...cueKeys.map(k=>r.cues[k]?'https://x.com/thsottiaux/status/'+r.cues[k]:'')].join(','));
  return [keys.join(','),...lines].join('\r\n');
}
