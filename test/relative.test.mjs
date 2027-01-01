import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePost} from '../lib/parse.mjs';
import {parseMirror,fetchMirror} from '../lib/mirror.mjs';
import {upcoming,resetStamp,replayEvent} from '../public/reset.js';

const start=Date.parse('2027-01-07T10:37:00+09:00');
const iso=min=>new Date(start+min*60000).toISOString();
const id=String((BigInt(start)-1288834974657n)<<22n);
const url='https://x.com/thsottiaux/status/'+id;
const tokyo='Asia/Tokyo';
const original=(text,created_at=iso(0))=>parsePost({id,text,created_at});
const feed=(text,minutes=3,events=[])=>({profile:{handle:'thsottiaux'},tweets:[{id,url,text}],
  events,fetched_at:iso(minutes),stale:false});

test('a relative reset uses publication time, even if the first poll is late',()=>{
  for(const text of ['Reset will come in 24hours','Reset in 24 hours','Codex reset 24h from now','Reset in 1 day']){
    const {events}=parseMirror(feed(text,15));
    const next=upcoming(events,start+900000);
    assert.equal(next.postedAt,iso(0));
    assert.equal(next.at,iso(1440));
    assert.deepEqual(resetStamp(next,tokyo),{date:'01/08',time:'10:37'});
    assert.equal(resetStamp(next,'America/Los_Angeles').time,'17:37');
  }
});

test('within and approximate intervals keep their precision',()=>{
  const [before]=original('Codex reset within the next 90 minutes');
  assert.equal(before.at,iso(90));
  assert.equal(before.precision,'before');
  const [approx]=original('Reset in about 1.5 hours');
  assert.equal(approx.at,iso(90));
  assert.equal(approx.precision,'around');
});

test('24 hours means 24 elapsed hours across Pacific DST transitions',()=>{
  for(const when of ['2027-03-13T23:37:00-08:00','2027-11-06T23:37:00-07:00']){
    assert.equal(Date.parse(original('Reset in 24h',when)[0].at)-Date.parse(when),86400000);
  }
});

test('a stated deadline wins and an early measurement clears the globe',()=>{
  for(const text of ['Codex reset tomorrow by 6pm PST','Reset will come in 24hours by 6pm PST']){
    const [next]=parseMirror(feed(text)).events;
    assert.equal(next.at,iso(1463));
    assert.equal(next.precision,'before');
    assert.match(resetStamp(next,tokyo).time,/^11:00/);
    const observed={id,url,group:'reset',scope:'global',announcement_state:'announced',
      source:'operator-observed',observation_result:'reset_observed',observed_at:iso(1451)};
    const {events}=parseMirror(feed(text,1452,[observed]));
    assert.equal(events[0].at,iso(1463));
    assert.equal(events[0].verifiedAt,iso(1451));
    assert.equal(resetStamp(replayEvent(events[0]),tokyo).time,'10:48');
    assert.equal(upcoming(events,Date.parse(iso(1452))),undefined);
  }
});

test('uncertain, unrelated or conflicting wording cannot start a countdown',()=>{
  for(const text of ['Could we reset in 24 hours?','Reset in 24h if capacity allows','Password reset in 24h',
    'Potential reset in 24 hours','Reset in 24 hours or 48 hours','Reset in 2h or in 3h','Reset in 0 hours',
    'Reset in 24h or 48h','Reset in 2 hours and 30 minutes','We may reset tomorrow','Factory reset tomorrow','Reset in 3-5 hours','Hopefully a reset in 24h']){
    assert.deepEqual(original(text),[],text);
  }
});

test('the app gets the original for review even without a calendar time, never stale or wrong-author feeds',async()=>{
  const raw=feed('Maybe a reset? 👀');
  const received=[];
  for(const input of [raw,{...raw,stale:true},{...raw,profile:{handle:'someone_else'}}]){
    await assert.rejects(fetchMirror({fetcher:async()=>({ok:true,json:async()=>input}),onFeed:data=>received.push(data)}));
  }
  assert.deepEqual(received,[raw]);
});
