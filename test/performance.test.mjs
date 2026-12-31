import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {replay,recorded,summarize,sourceScore,validLog,resetDays} from '../lib/performance.mjs';
import {appendSnapshot} from '../lib/record.mjs';
import {archiveDay} from '../lib/mirror.mjs';

const file=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const seed=file('public/forecast-log.json');
const hours=3600000;
const t=Date.parse(seed.forecasts[0].at);
const stamp=n=>new Date(t+n*hours).toISOString();

test('Brier uses probabilities and excludes unresolved rows, with bins including 100%',()=>{
  const s=summarize([{p:.8,base:.5,y:1},{p:1,base:.5,y:0},{p:0,y:null}]);
  assert.equal(s.n,2);assert.equal(s.brier,.52);assert.equal(s.baseline,.25);
  assert.equal(s.bins[0].n,2);assert.equal(s.observed,.5);
  assert.equal(summarize([{p:.5,y:null}]),null);
});
test('Unknown horizon provider numbers are guarded and never converted into percent accuracy',()=>{
  const b={sample_size:433,brier:.119,baseline_brier:.119,status:'tracked',better_than_naive:true};
  assert.deepEqual(sourceScore({backtest:b}),{sample:433,brier:.119,baseline:.119});
  for(const patch of [{sample_size:0},{brier:null},{baseline_brier:5},{status:'unavailable'}])
    assert.equal(sourceScore({backtest:{...b,...patch}}),null);
});
test('Replay uses only previous completed intervals and baseline windows already closed',()=>{
  const days=Array.from({length:9},(_,i)=>'2026-01-'+String(i*2+1).padStart(2,'0'));
  assert.deepEqual(replay(days,'2026-01-17',24),[]);
  for(const h of [24,48]){
    const [a]=replay(days,'2026-01-22',h);
    const [b]=replay([...days,'2026-01-18','2026-01-21'],'2026-01-22',h);
    assert.equal(a.date,'2026-01-18');assert.equal(a.p,b.p);assert.equal(a.base,b.base);
    assert.equal(a.base,h===24?9/17:1);
    assert.ok(Math.abs(a.p-(1-Math.exp(-h/48)))<1e-10);
    assert.equal(a.y,0);assert.equal(b.y,1);
  }
});
test('Bundled replay has 69 UTC reset days and independent 24/48 hour cutoffs',()=>{
  const a=file('data/archive.json').entries.map(e=>archiveDay(e.id,e.date));
  const d=resetDays(file('data/seed.json'),a);assert.equal(d.length,69);
  for(const [h,n,events,score,ref] of [[24,301,60,'0.175','0.168'],[48,300,109,'0.267','0.259']]){
    const rows=replay(d,'2026-12-30',h);
    assert.equal(rows.at(0).date,'2026-03-05');
    const s=summarize(rows);assert.equal(s.n,n);assert.equal(s.events,events);
    assert.equal(s.brier.toFixed(3),score);assert.equal(s.baseline.toFixed(3),ref);
  }
});
test('Actual samples require a full window and reporting delay, start exclusive and end inclusive',()=>{
  const log={...seed,observations:[stamp(0),stamp(48)],checks:[stamp(72)]};
  assert.ok(validLog(log));
  assert.equal(recorded(log,24,t+47*hours)[0].status,'pending');
  assert.equal(recorded(log,24,t+49*hours)[0].status,'gap');
  assert.equal(recorded(log,24,t+72*hours)[0].y,0);
  assert.equal(recorded(log,48,t+72*hours)[0].y,1);
  const unknown={...log,uncertain:[stamp(1).slice(0,10)]};
  assert.equal(recorded(unknown,24,t+72*hours)[0].status,'unknown');
  assert.equal(recorded(unknown,48,t+72*hours)[0].y,1);
  assert.equal(recorded({...log,checks:[stamp(97)]},24,t+98*hours)[0].y,null);
});
test('Reject duplicate forecasts, malformed timestamps, invalid and reversed probabilities',()=>{
  const f=seed.forecasts[0];
  assert.equal(validLog({...seed,forecasts:[f,f]}),false);
  for(const patch of [{odds:[70,60]},{base:[null,0]},{at:'bad'},{capturedAt:stamp(3)}])
    assert.equal(validLog({...seed,forecasts:[{...f,...patch}]}),false);
});
test('Recorder preserves original odds, requires fresh data and keeps verified global observations',()=>{
  const id='2138086935554113935',url='https://x.com/thsottiaux/status/'+id;
  const raw={updated_at:stamp(24),probabilities:{rounded_24h:20,rounded_48h:35,model_24h:12,model_48h:23}};
  const event={id,url,group:'reset',source:'operator-observed',scope:'global',observed_at:stamp(1),
    announcement_state:'announced',observation_result:'reset_observed'};
  const feed={fetched_at:stamp(24),events:[event],tweets:[]};
  const once=appendSnapshot(seed,raw,feed,t+24*hours);
  assert.deepEqual(once.observations,[stamp(1)]);assert.equal(once.forecasts.length,2);
  const other={...raw,probabilities:{...raw.probabilities,rounded_24h:28}};
  assert.deepEqual(appendSnapshot(once,other,feed,t+24*hours),once);
  assert.deepEqual(appendSnapshot(seed,raw,{...feed,events:[{...event,scope:'personal'}]},t+24*hours).observations,[]);
  assert.throws(()=>appendSnapshot(seed,raw,{...feed,stale:true},t+24*hours));
  assert.throws(()=>appendSnapshot(seed,raw,feed,t+25*hours));
});

test('CSV includes each horizon, numeric probabilities and a blank result while pending',async()=>{
  const {performanceCsv}=await import('../lib/performance.mjs');
  const days=resetDays(file('data/seed.json'),file('data/archive.json').entries.map(e=>archiveDay(e.id,e.date)));
  const csv=performanceCsv(replay(days,'2026-12-30',48),48,false).split('\r\n');
  assert.equal(csv.length,301);assert.equal(csv[1].split(',')[1],'48');
  assert.equal(csv.at(-1).split(',')[0],'2026-12-29T00:00:00Z');
  const future=performanceCsv(recorded(seed,24,t+hours),24,true).split('\r\n');
  assert.equal(future.length,2);assert.ok(future[1].endsWith(',0.5,0.11,,pending'));
});
