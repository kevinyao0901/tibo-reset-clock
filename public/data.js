import { fetchMirror } from './lib/mirror.mjs';
import { fetchForecast } from './lib/forecast.mjs';

const key='tibo:mirror:v3', delayKey='tibo:poll-after', manualKey='tibo-manual';
const PERIOD=5*60000;
export function read(name, fallback){
  try { return JSON.parse(localStorage.getItem(name))??fallback } catch {return fallback}
}
export function save(name,data){
  try {localStorage.setItem(name,JSON.stringify(data));return true} catch{return false}
}

export function manual(){
  const entries=read(manualKey,[]);
  return Array.isArray(entries)?entries.filter(e=>e?.source==='manual'&&Number.isFinite(Date.parse(e.at))):[];
}
export function updateManual(entries){
  return save(manualKey,entries);
}

export function monitor(fn){
  let snapshot, pending=false;
  const archive=new Map();
  function send(data,status){
    if(data){
      for(const e of data.archive||[])archive.set(e.id,e);
      snapshot={...data,archive:[...archive.values()]};
    }
    fn({...snapshot,status,retry:read(delayKey,0)});
  }
  async function poll(force=false){
    if(pending)return;
    const now=Date.now();
    const cached=read(key,null);
    const ok=cached?.events?.length && cached.lastChecked;
    const elapsed=ok?now-Date.parse(cached.lastChecked):Infinity;
    if(ok&&(!snapshot?.lastChecked||cached.lastChecked>snapshot.lastChecked)){
      // Carry newly linked observations into an older on-device snapshot.
      const linked=new Map((snapshot?.events||[]).filter(e=>e.observedVia==='preview').map(e=>[e.id,e]));
      cached.events=cached.events.map(e=>!e.verifiedAt&&linked.has(e.id)?{...e,...linked.get(e.id)}:e);
      send(cached,!navigator.onLine?'offline':elapsed>=PERIOD*2?'cache':cached.stale?'stale':'live');
    }
    if(document.hidden)return;
    if(!navigator.onLine){send(snapshot,'offline');return}
    if((!force && elapsed<PERIOD)||read(delayKey,0)>now)return;
    pending=true;
    save(delayKey,now+61000);
    send(snapshot,'pending');
    try{
      const data=await fetchMirror();
      // Preserve dated posts after they rotate off the short feed. A newer
      // dated announcement replaces its earlier, day-only placeholder.
      const events=new Map((snapshot?.events||[]).map(e=>[e.id,e]));
      for(const event of data.events){
        const prior=events.get(event.id);
        if(prior?.type==='deadline'&&event.precision==='observed'){
          events.set(event.id,{...prior,verifiedAt:event.verifiedAt});
        }else events.set(event.id,{...prior,...event});
      }
      const replaced=new Set([...events.values()].map(e=>e.previewUrl).filter(Boolean));
      data.events=[...events.values()].filter(e=>!replaced.has(e.tweetUrl))
        .sort((a,b)=>b.postedAt.localeCompare(a.postedAt)).slice(0,500);
      for(const e of data.archive)archive.set(e.id,e);
      data.archive=[...archive.values()];
      save(key,data);
      send(data,data.stale?'stale':'live');
    }catch(error){
      save(delayKey,Date.now()+Math.max(61000,error.retryAfter||PERIOD));
      send(snapshot,error.status===429?'limit':'error');
    }finally{pending=false}
  }
  function refresh(force=false){
    return navigator.locks?.request ? navigator.locks.request('tibo-sync',{ifAvailable:true},lock=>lock&&poll(force)):poll(force);
  }
  async function start(){
    let seed;
    try{seed=await fetch('/seed.json').then(r=>r.json())}catch{}
    send(seed||{events:[]},navigator.onLine?'cache':'offline');
    refresh();
    setInterval(()=>refresh(),15000);
    document.addEventListener('visibilitychange',()=>refresh());
    window.addEventListener('online',()=>refresh());
    window.addEventListener('offline',()=>send(snapshot,'offline'));
    window.addEventListener('storage',e=>{if(e.key===key)refresh()});
  }
  start();
  return ()=>refresh(true);
}

// Forecast failures must never delay a calendar update. Coordinate tabs using
// a separate lock and throttle even when localStorage is unavailable.
export function monitorForecast(update){
  const key='tibo:forecast:v1', delay='tibo:forecast-after';
  let pending=false,after=0,latest;
  function cached(){
    const data=read(key,null);
    if(data?.stamp&&(!latest||data.stamp>latest.stamp)&&Array.isArray(data.windows)&&data.windows.length===2){
      latest=data;update(data,'cache');
    }
  }
  async function poll(){
    cached();
    if(pending||document.hidden||!navigator.onLine||Date.now()<Math.max(after,read(delay,0)))return;
    pending=true;
    after=Date.now()+PERIOD;save(delay,after);
    try{
      const data=await fetchForecast();
      latest=data;save(key,data);update(data,'live');
    }catch(e){
      after=Date.now()+Math.max(PERIOD,e.retryAfter||0);save(delay,after);
      update(latest,'error');
    }finally{pending=false}
  }
  function refresh(){
    if(navigator.locks?.request)navigator.locks.request('tibo-forecast',{ifAvailable:true},lock=>lock&&poll());
    else poll();
  }
  cached();
  if(!latest)update(null,!navigator.onLine?'offline':read(delay,0)>Date.now()?'error':'pending');
  refresh();
  setInterval(refresh,30000);
  window.addEventListener('storage',e=>{if(e.key===key)cached()});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  window.addEventListener('offline',()=>update(latest,'offline'));
}
