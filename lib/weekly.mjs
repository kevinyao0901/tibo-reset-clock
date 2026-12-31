import {resetDays} from './performance.mjs';
import {postTime} from './signals.mjs';

export const DAY=86400000,WEEK=7*DAY;
const date=t=>new Date(t).toISOString().slice(0,10);
const validDate=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&date(Date.parse(s))===s;
const midnight=t=>Math.floor(t/DAY)*DAY;
export const monday=t=>midnight(t)-(new Date(t).getUTCDay()+6)%7*DAY;
export const nextWeek=t=>date(monday(t)+WEEK);
const hasReset=(start,events)=>Number(events.some(t=>t>=start&&t<start+WEEK));

// Each seven-day block supplies one binary observation. Incomplete days never
// enter the calculation. At the Monday issue time all blocks are Mon–Sun.
function blocks(events,asOf){
  const history=[];
  for(let t=midnight(asOf)-WEEK;t>=events[0];t-=WEEK)history.push(hasReset(t,events));
  return history;
}

function weighted(history){
  let sum=0,n=0;
  for(const [i,y] of history.entries()){
    const w=2**(-i/4);
    sum+=y*w;n+=w;
  }
  if(!n)throw new Error('Missing seven-day history');
  return sum/n;
}

export function weeklyOdds(days,at){
  const events=days.filter(validDate).sort().map(Date.parse).filter(t=>t<midnight(at));
  return weighted(blocks(events,at));
}

// Forecast on Monday for the FOLLOWING Monday, leaving one full week between
// the history cutoff and the target. Additional models are only for offline QA.
export function weeklyReplay({days,through},compare=false){
  const events=[...new Set(days.filter(d=>validDate(d)&&d<=through))].sort().map(Date.parse);
  const rows=[];
  if(events.length<9||!validDate(through))return rows;
  const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
  for(let t=monday(events[8])+WEEK;t+2*WEEK<=Date.parse(through)+DAY;t+=WEEK){
    const history=blocks(events,t);
    if(history.length<8)continue;
    const row={at:date(t),start:nextWeek(t),p:weighted(history),y:hasReset(t+WEEK,events)};
    if(compare){
      const recent=events.filter(d=>d<t).slice(-9);
      row.all=mean(history);
      row.lastEight=mean(history.slice(0,8));
      row.interval=1-Math.exp(-8*WEEK/(recent.at(-1)-recent[0]));
    }
    rows.push(row);
  }
  return rows;
}

export function weeklyScore(rows,key='p'){
  const done=rows.filter(r=>r.y===0||r.y===1);
  return done.length?done.reduce((n,r)=>n+(r[key]-r.y)**2,0)/done.length:null;
}

const validPost=id=>typeof id==='string'&&/^\d{18,19}$/.test(id);
const later=(a,b)=>!!a&&(!b||BigInt(a)>BigInt(b));
export function validWeeklyLog(log){
  return log?.schema==='weekly-v1'&&Array.isArray(log.days)&&log.days.every(validDate)&&
    Array.isArray(log.forecasts)&&log.forecasts.every((f,i)=>{
      const t=Date.parse(f?.at),prev=log.forecasts[i-1];
      return Number.isFinite(t)&&f.at===new Date(t).toISOString()&&f.start===nextWeek(t)&&
        Number.isFinite(f.p)&&f.p>=0&&f.p<=1&&['week','post','launch'].includes(f.reason)&&
        (f.latest===null||validPost(f.latest)&&postTime(f.latest)<=f.at)&&
        (!i||prev.at<f.at&&(prev.start!==f.start||later(f.latest,prev.latest)));
    });
}

export function freshFeed(feed,now){
  const at=Date.parse(feed?.fetchedAt);
  return !feed?.stale&&Array.isArray(feed?.events)&&Object.hasOwn(feed,'latestPost')&&
    at<=now&&now-at<=30*60000&&nextWeek(at)===nextWeek(now);
}

// One immutable receipt per trigger. A poll may add an observation to history
// without touching the issued prediction. Repeated feeds are idempotent.
export function updateWeekly(previous,dataset,feed,now){
  const prev=previous??{schema:'weekly-v1',days:[],forecasts:[]};
  if(!validWeeklyLog(prev))throw new Error('Invalid weekly log');
  if(!freshFeed(feed,now))return prev;
  const last=prev.forecasts.at(-1),at=feed.fetchedAt,t=Date.parse(at);
  if(last&&at<=last.at||t<Date.parse(dataset.through)+DAY)return prev;
  const incoming=resetDays(feed.events,feed.archive||[]).filter(d=>d>dataset.through&&d<=date(t));
  const days=[...new Set([...prev.days,...incoming])].sort();
  const post=feed.latestPost;
  const newer=validPost(post)&&postTime(post)<=at&&later(post,last?.latest);
  const start=nextWeek(t);
  if(last?.start===start&&!newer)return days.length===prev.days.length?prev:{...prev,days};
  const p=weeklyOdds([...dataset.days,...days],t);
  const receipt={at,start,p,latest:newer?post:last?.latest??null,
    reason:!last?'launch':last.start!==start?'week':'post'};
  return {...prev,days,forecasts:[...prev.forecasts,receipt]};
}

export function currentWeekly(log,now){
  const row=log?.forecasts?.at(-1);
  return row?.start===nextWeek(now)&&Date.parse(row.at)<=now?row:null;
}

export function weeklyCsv(rows){
  return ['issued_utc,target_monday_utc,probability,reset_observed',
    ...rows.map(r=>[r.at,r.start,r.p,r.y??''].join(','))].join('\r\n');
}

// Score only the first published receipt per target week. A later feed check
// must cover the reporting delay. Missing weeks never become easy negatives.
export function publishedWeeks(log,now){
  if(!validWeeklyLog(log))return [];
  const rows=[],seen=new Set();
  for(const f of log.forecasts){
    if(seen.has(f.start)||Date.parse(f.at)>now)continue;
    seen.add(f.start);
    const start=Date.parse(f.start),end=start+WEEK;
    const checked=log.forecasts.some(r=>{
      const t=Date.parse(r.at);
      return t<=now&&t>=end+DAY&&t<=end+8*DAY;
    });
    const y=checked?hasReset(start,log.days.map(Date.parse)):null;
    rows.push({...f,y});
  }
  return rows;
}
