import {parseForecast,currentForecast} from './forecast.mjs';
import {parseMirror,MIRROR_SOURCE} from './mirror.mjs';
import {predict,experiment} from './models.mjs';
import {validLog,sourceScore} from './performance.mjs';

export function appendSnapshot(previous,raw,feed,now,dataset){
  const log=previous?structuredClone(previous):{
    schema:1,source:MIRROR_SOURCE,forecasts:[],checks:[],observations:[],uncertain:[]
  };
  if(!validLog(log))throw new Error('Invalid prior log');
  const data=parseMirror(feed);
  const f=parseForecast(raw);
  const latest=Math.max(...data.events.map(e=>Math.max(Date.parse(e.postedAt)||0,Date.parse(e.verifiedAt)||0)));
  if(!currentForecast(f,now,latest)||now<f.stamp)throw new Error('Forecast not current');
  const asOf=Date.parse(data.fetchedAt);
  if(data.stale||now-asOf>1800000||asOf>now)throw new Error('Feed not current');
  const at=new Date(f.stamp).toISOString();
  if(log.forecasts.at(-1)?.at.slice(0,10)===at.slice(0,10))return log;
  const version=raw.model?.version;
  log.forecasts.push({at,capturedAt:new Date(now).toISOString(),odds:f.windows.map(w=>w.number),
    base:f.windows.map(w=>w.baseline),signal:f.signal,
    version:typeof version==='string'&&/^[\w.-]{1,36}$/.test(version)?version:null});
  if(dataset){
    const trial=predict(dataset,experiment(dataset),data,now);
    if(trial)log.forecasts.at(-1).trial=trial;
  }
  const summary=sourceScore(raw);
  if(summary)log.provider={at,...summary};
  const global=feed.events.filter(e=>e.scope==='global'&&e.group==='reset'&&!e.banked_grant);
  const timed=new Set(global.filter(e=>e.announcement_state==='announced').map(e=>'x-'+e.id));
  const observations=new Set(log.observations);
  const verified=new Set();
  for(const e of data.events){
    if(!timed.has(e.id)||!e.verifiedAt||Date.parse(e.verifiedAt)>asOf)continue;
    observations.add(e.verifiedAt);verified.add(e.id);
    if(e.previewUrl)verified.add('x-'+e.previewUrl.split('/').pop());
  }
  const first=log.forecasts[0].at;
  const unknown=new Set(log.uncertain);
  for(const e of data.archive){
    if(!verified.has(e.id)&&e.date>=first.slice(0,10))unknown.add(e.date);
  }
  log.uncertain=[...unknown].sort();
  log.observations=[...observations].filter(t=>t>first).sort();
  log.checks=[...new Set([...log.checks,data.fetchedAt])].sort();
  if(!validLog(log))throw new Error('Inconsistent forecast or missing comparison');
  return log;
}
