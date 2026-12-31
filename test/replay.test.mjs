import test from 'node:test';
import assert from 'node:assert/strict';
import {recordedResets,replayEvent,replayId,resetStamp} from '../public/reset.js';
import {daylight} from '../public/sun.js';
import {events} from '../scripts/dataset.mjs';

const at=Date.parse('2026-12-31T00:00:00Z');
const id='x-2138086935554113935';
test('Only distinct observations, chronological, excluding date-only records and reminders',()=>{
  const entries=recordedResets([...events,events[0],{id:'local',source:'manual',verifiedAt:new Date(at).toISOString()},
    {id:'future',source:'mirror',verifiedAt:'2027-01-01T00:00:00Z'}],at);
  assert.equal(entries.length,18);
  assert.equal(entries.at(-1).id,id);
  assert.ok(entries.every((e,i)=>!i||e.verifiedAt>=entries[i-1].verifiedAt));
  assert.equal(replayEvent({source:'mirror',date:'2026-12-30'}),undefined);
});
test('Replay well before a deadline does not change the original scheduled time',()=>{
  const source=events.find(e=>e.id===id),e=replayEvent(source);
  assert.equal(e.at,'2026-12-30T01:48:51.000Z');
  assert.equal(source.at,'2026-12-30T02:00:00.000Z');
  assert.deepEqual(resetStamp(e,'America/Los_Angeles'),{date:'12/29',time:'17:48'});
  assert.deepEqual(resetStamp(e,'Asia/Tokyo'),{date:'12/30',time:'10:48'});
  assert.equal(daylight(Date.parse(e.at),{lat:35.7,lon:139.7}),true);
  assert.equal(daylight(Date.parse(e.at),{lat:37.8,lon:-122.4}),false);
  assert.equal(daylight(at,{zone:'UTC'}),null);
});
test('Shared links only accept an X ID. They cannot supply an observation time or city',()=>{
  assert.equal(replayId('#replay-2138086935554113935'),id);
  for(const hash of ['#top','#replay-1','#replay-2138086935554113935?at=now','#replay-local'])
    assert.equal(replayId(hash),null);
});
