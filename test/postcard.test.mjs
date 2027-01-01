import test from 'node:test';
import assert from 'node:assert/strict';
import {postcardData} from '../public/postcard.js';
import {events} from '../scripts/dataset.mjs';
import {recordedResets,replayEvent,replayId} from '../public/reset.js';

const now=Date.parse('2026-12-31T00:00Z');
const city={zone:'Asia/Tokyo',lat:35.7,lon:139.7};
const observations=recordedResets(events,now);
const entry=observations.at(-1);
test('A replay postcard matches the observed instant, even when the deadline was later',()=>{
  const model=postcardData(entry,city,now);
  assert.deepEqual(model.here,{date:'2026-12-30',time:'10:48',offset:'UTC+9'});
  assert.deepEqual(model.reference,{date:'2026-12-29',time:'17:48',offset:'UTC-8'});
  assert.equal(model.sunlit,true);
  assert.deepEqual(postcardData(replayEvent(entry),city,now),model);
});
test('Every recorded observation shares a link with only the post ID',()=>{
  assert.equal(observations.length,18);
  for(const item of observations){
    const model=postcardData(item,city,now);
    const url=new URL(model.url);
    assert.equal(url.origin,'https://tibo-reset-atlas.zg96ftnbm5.chatgpt.site');
    assert.equal(url.search,'');
    assert.equal(url.pathname,'/');
    assert.equal(replayId(url.hash),item.id);
    assert.equal(model.url,postcardData(item,{zone:'UTC'},now).url);
    assert.equal(model.filename,'tibo-reset-'+item.id.slice(2)+'.png');
  }
});
test('Private, unobserved, malformed, and future records never generate a postcard',()=>{
  for(const overrides of [{source:'manual'},{verifiedAt:undefined},{verifiedAt:'bad'},{verifiedAt:'2027-01-01Z'},{id:'manual'},{id:entry.id+'?zone=Tokyo'}]){
    assert.equal(postcardData({...entry,...overrides},city,now),undefined);
  }
});
test('The Pacific view compares to UTC and offsets follow the observation date',()=>{
  const summer={...entry,verifiedAt:'2026-06-10T00:30Z'};
  const model=postcardData(summer,{zone:'America/Los_Angeles'},now);
  assert.deepEqual(model.here,{date:'2026-06-09',time:'17:30',offset:'UTC-7'});
  assert.equal(model.referenceZone,'UTC');
  assert.equal(model.reference.time,'00:30');
  assert.equal(model.sunlit,null);
  assert.equal(postcardData(summer,{zone:'Asia/Kathmandu'},now).here.offset,'UTC+5:45');
});
