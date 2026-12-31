import test from 'node:test';
import assert from 'node:assert/strict';
import {parseForecast,fetchForecast,currentForecast} from '../lib/forecast.mjs';

const sample={
  updated_at:'2026-12-31T00:00:00Z',confidence:'medium',
  probabilities:{rounded_24h:11,rounded_48h:21,model_24h:11,model_48h:21,
    range_24h:{lower:.057,upper:.199},range_48h:{lower:.131,upper:.31}},
  wait_comparison:{sample:8},reset_outlook:{rounded_24h:90,rounded_48h:95}
};
test('Only cumulative global odds are displayed, with uncertainty and recent sample',()=>{
  const f=parseForecast(sample);
  assert.deepEqual(f.windows.map(w=>w.number),[11,21]);
  assert.deepEqual(f.windows.map(w=>w.bounds),[[6,20],[13,31]]);
  assert.equal(f.intervals,8);assert.equal(f.signal,'history');
});
test('An explicit reset supersedes a hint, only Tibo links are accepted',()=>{
  const url='https://x.com/thsottiaux/status/2138086935554113935';
  const hint={...sample,tease_signal:{url}};
  assert.equal(parseForecast(hint).signal,'hint');
  assert.equal(parseForecast(hint).url,url);
  const f=parseForecast({...hint,official_signal:{url:url.replace('thsottiaux','other')}});
  assert.equal(f.signal,'commitment');assert.equal(f.url,null);
  assert.equal(parseForecast({...hint,tease_signal:{active:false}}).signal,'history');
});
test('Do not show stale, contradictory, missing or out-of-range forecasts',()=>{
  for(const patch of [{stale:true},{updated_at:null},{probabilities:{}},
    ...[null,'45',-1,22,103].map(n=>({probabilities:{...sample.probabilities,rounded_24h:n}}))]){
    assert.throws(()=>parseForecast({...sample,...patch}));
  }
  const f=parseForecast(sample);
  assert.ok(currentForecast(f,f.stamp+300000,f.stamp-1));
  assert.ok(!currentForecast(f,f.stamp+300000,f.stamp+1));
  assert.ok(!currentForecast(f,f.stamp+1800001,0));
  assert.ok(!currentForecast(f,f.stamp-120001,0));
});
test('Forecast fetch omits credentials and honors a rate limit',async()=>{
  const fetcher=async(url,options)=>{
    assert.equal(url,'https://codex-reset.com/api/forecast');
    assert.equal(options.credentials,'omit');
    return new Response('',{status:429,headers:{'Retry-After':'420'}});
  };
  await assert.rejects(fetchForecast({fetcher}),{status:429,retryAfter:420000});
});
