// A replay is a different data series from immutable, contemporaneous forecasts.
const DAY=86400000;
const day=ms=>new Date(ms).toISOString().slice(0,10);
const validDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&day(Date.parse(s))===s;
const time=s=>typeof s==='string'&&s.endsWith('Z')?Date.parse(s):NaN;
const prob=p=>Number.isFinite(p)&&p>=0&&p<=1;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;

export function sourceScore(raw){
  const b=raw?.backtest;
  if(b?.status!=='tracked'||!Number.isSafeInteger(b.sample_size)||b.sample_size<1||
    !prob(b.brier)||!prob(b.baseline_brier))return null;
  return {sample:b.sample_size,brier:b.brier,baseline:b.baseline_brier};
}

export function summarize(rows){
  const done=rows.filter(r=>prob(r.p)&&(r.y===0||r.y===1));
  if(!done.length)return null;
  const paired=done.filter(r=>prob(r.base));
  const loss=(rs,key)=>mean(rs.map(r=>(r[key]-r.y)**2));
  const rate=rs=>({n:rs.length,events:rs.filter(r=>r.y===1).length,expected:mean(rs.map(r=>r.p)),observed:mean(rs.map(r=>r.y))});
  const bins=[];
  for(let i=0;i<5;i++){
    const band=done.filter(r=>Math.min(4,Math.floor(r.p*5))===i);
    if(band.length)bins.push({band:i,...rate(band)});
  }
  const brier=loss(done,'p');
  const baseline=paired.length===done.length?loss(done,'base'):null;
  return {...rate(done),brier,baseline,bins};
}

// Use UTC day boundaries for the coarse archive. Multiple resets in the
// same day are a single "yes" for this binary target.
export function resetDays(events,archive){
  const days=new Set(),seen=new Set();
  for(const e of events){
    if(e.source!=='mirror'||!Number.isFinite(time(e.verifiedAt)))continue;
    days.add(day(time(e.verifiedAt)));seen.add(e.id);
    if(e.previewUrl)seen.add('x-'+e.previewUrl.split('/').pop());
  }
  for(const e of archive){
    if(e.source==='mirror'&&e.type==='archive'&&!seen.has(e.id)&&validDay(e.date))days.add(e.date);
  }
  return [...days].sort();
}

export function replay(days,through,hours){
  if(![24,48].includes(hours)||!validDay(through))return [];
  const dates=[...new Set(days.filter(d=>validDay(d)&&d<=through))].sort().map(d=>Date.parse(d)/DAY);
  // At each midnight only use gaps completed on earlier days. This deliberately
  // simple exponential waiting-time model is not the provider's private formula.
  if(dates.length<9)return [];
  const yes=new Set(dates),span=hours/24,start=dates[0],stop=Date.parse(through)/DAY+1;
  const outcome=t=>Number(yes.has(t)||(span===2&&yes.has(t+1)));
  let hits=0,n=0,j=0;
  const rows=[];
  for(let t=start;t+span<=stop;t++){
    if(t-span>=start){hits+=outcome(t-span);n++}
    while(j<dates.length&&dates[j]<t)j++;
    if(j<9)continue;
    let sum=0,weight=0;
    for(let i=j-8;i<j;i++){
      const w=2**(-(t-dates[i])/60);
      weight+=w;sum+=w*(dates[i]-dates[i-1]);
    }
    rows.push({date:day(t*DAY),p:1-Math.exp(-span*weight/sum),base:hits/n,y:outcome(t)});
  }
  return rows;
}

function pair(a){
  return Array.isArray(a)&&a.length===2&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&a[0]<=a[1];
}
function validTrial(r){
  const trial=r.trial;
  if(trial===undefined)return true;
  const probabilities=a=>Array.isArray(a)&&a.length===2&&a.every(prob)&&a[0]<=a[1];
  return trial?.at===r.capturedAt&&trial.model==='decay'&&probabilities(trial.odds)&&
    probabilities(trial.base)&&(trial.post===null||/^\d{18,19}$/.test(trial.post));
}

export function validLog(log){
  return log?.schema===1&&log.source==='https://codex-reset.com/'&&Array.isArray(log.forecasts)&&
    log.forecasts.every((r,i)=>Number.isFinite(time(r.at))&&Number.isFinite(time(r.capturedAt))&&
      time(r.capturedAt)>=time(r.at)&&time(r.capturedAt)-time(r.at)<=1800000&&
      (!i||day(time(r.at))>day(time(log.forecasts[i-1].at)))&&pair(r.odds)&&pair(r.base)&&validTrial(r))&&
    Array.isArray(log.checks)&&log.checks.every(s=>Number.isFinite(time(s)))&&
    Array.isArray(log.observations)&&log.observations.every(s=>Number.isFinite(time(s)))&&
    Array.isArray(log.uncertain)&&log.uncertain.every(validDay);
}

export function recorded(log,hours,now=Date.now(),trial=false){
  if(!validLog(log)||![24,48].includes(hours))return [];
  const index=hours===24?0:1;
  const checks=log.checks.map(time).filter(t=>t<=now);
  const observations=log.observations.map(time).filter(t=>t<=now);
  return log.forecasts.filter(f=>time(f.capturedAt)<=now&&(!trial||f.trial)).map(entry=>{
    const f=trial?entry.trial:entry;
    const t=time(f.at),end=t+hours*3600000;
    // Wait for the whole window and a full reporting day for both outcomes.
    // A long data gap must not turn missing reports into a correct negative.
    const settled=checks.some(c=>c>=end+DAY&&c<=end+3*DAY);
    const hit=observations.some(v=>v>t&&v<=end);
    const ambiguous=log.uncertain.some(d=>Date.parse(d)<=end&&Date.parse(d)+DAY>t);
    const status=now<end+DAY?'pending':!settled?'gap':!hit&&ambiguous?'unknown':'scored';
    return {date:f.at,signal:f.signal,p:trial?f.odds[index]:f.odds[index]/100,base:trial?f.base[index]:f.base[index]/100,
      y:status==='scored'?Number(hit):null,status};
  });
}

export function performanceCsv(rows,hours,live){
  const fields=['start_utc','hours','series','forecast','reference','observed','status'];
  const lines=rows.map(r=>[live?r.date:r.date+'T00:00:00Z',hours,live?'recorded':'replay',
    r.p,r.base,r.y??'',r.status||'scored'].join(','));
  return [fields.join(','),...lines].join('\r\n');
}
