import test from 'node:test';
import assert from 'node:assert/strict';
import {dataset} from '../scripts/dataset.mjs';
import {parseMirror} from '../lib/mirror.mjs';
import {DAY,WEEK,monday,nextWeek,weeklyOdds,weeklyReplay,weeklyScore,weeklyCsv,
  updateWeekly,currentWeekly,validWeeklyLog,publishedWeeks} from '../lib/weekly.mjs';

const at=Date.parse('2026-12-31T13:20:12Z');
const first='2138509638547222619',reply='2138509895813218755';
const tweet=(id,text)=>({id,text,url:'https://x.com/thsottiaux/status/'+id});
const iso=t=>new Date(t).toISOString();
const feed=(time,latestPost=first,events=[])=>({latestPost,fetchedAt:iso(time),events,archive:[]});
const start=updateWeekly(null,dataset,feed(at),at);

test('One target week everywhere, including New Year, leap day and DST',()=>{
  assert.equal(nextWeek(at),'2027-01-04');
  const edge=monday(at)+WEEK;
  assert.equal(nextWeek(edge-1),'2027-01-04');
  assert.equal(nextWeek(edge),'2027-01-11');
  assert.equal(nextWeek(Date.parse('2028-02-29')),'2028-03-06');
  assert.equal(nextWeek(Date.parse('2027-03-14T01:59:59-08:00')),'2027-03-15');
  assert.equal(nextWeek(Date.parse('2027-03-14T03:00:01-07:00')),'2027-03-15');
});
test('Two resets in the same block count once, recent weeks have higher weight',()=>{
  const cutoff=Date.parse('2027-01-04');
  const earlier=weeklyOdds(['2026-12-07'],cutoff);
  const later=weeklyOdds(['2026-12-07','2026-12-28'],cutoff);
  assert.ok(later>earlier);
  assert.equal(later,weeklyOdds(['2026-12-07','2026-12-28','2026-12-31','2027-01-04','2027-01-12'],cutoff));
  const weekly=Array.from({length:4},(_,i)=>2**(-i/4));
  assert.equal(earlier,weekly.at(-1)/weekly.reduce((a,b)=>a+b,0));
});
test('Seven-day forecast has a whole week of lead and uses settled targets only',()=>{
  const rows=weeklyReplay(dataset,true);
  assert.equal(rows.length,41);
  assert.equal(rows.reduce((n,r)=>n+r.y,0),32);
  assert.equal(weeklyScore(rows).toFixed(5),'0.21798');
  for(const k of ['all','lastEight','interval'])assert.ok(weeklyScore(rows)<weeklyScore(rows,k));
  for(const r of rows){
    const t=Date.parse(r.at);
    assert.equal(t,monday(t));
    assert.equal(Date.parse(r.start),t+WEEK);
    assert.equal(r.p,weeklyOdds(dataset.days,t));
    assert.ok(Date.parse(r.start)+WEEK<=Date.parse(dataset.through)+DAY);
  }
  const added=weeklyReplay({...dataset,days:[...dataset.days,'2026-11-10','2026-11-16']});
  assert.equal(added.find(r=>r.at==='2026-11-09').p,rows.find(r=>r.at==='2026-11-09').p);
  assert.equal(weeklyCsv(rows).split('\r\n').length,42);
});
test('Any verified new post triggers a refresh, including unrelated replies, independent of order',()=>{
  const announced=tweet(first,'Tomorrow = Reset');
  const unrelated=tweet(reply,'Thank you');
  const fake={...tweet('2138509895813218756','Thank you'),url:'https://x.com/other/status/2138509895813218756'};
  for(const tweets of [[unrelated,fake,announced],[announced,unrelated,fake]]){
    const data=parseMirror({fetched_at:iso(at+60000),events:[],tweets});
    assert.equal(data.latestPost,reply);
    const updated=updateWeekly(start,dataset,data,at+60000);
    assert.equal(updated.forecasts.length,2);
    assert.equal(updated.forecasts[1].reason,'post');
    assert.equal(updated.forecasts[1].p,start.forecasts[0].p);
    assert.equal(updateWeekly(updated,dataset,feed(at+120000,reply),at+120000),updated);
    assert.equal(updateWeekly(updated,dataset,feed(at+180000,first),at+180000),updated);
    assert.ok(validWeeklyLog(updated));
  }
  assert.equal(start.forecasts.length,1);
});
test('Monday changes target once and an expired forecast never occupies a new week',()=>{
  const t=monday(at)+WEEK;
  assert.equal(currentWeekly(start,t),null);
  assert.equal(updateWeekly(start,dataset,feed(t-1),t),start);
  const next=updateWeekly(start,dataset,feed(t+120000),t+120000);
  assert.equal(currentWeekly(next,t+120000).reason,'week');
  assert.equal(currentWeekly(next,t+120000).start,'2027-01-11');
  assert.equal(updateWeekly(next,dataset,feed(t+DAY),t+DAY),next);
  assert.equal(updateWeekly(start,dataset,{...feed(t),stale:true},t),start);
  assert.equal(updateWeekly(start,dataset,feed(t+1),t),start);
  assert.equal(updateWeekly(start,dataset,feed(t),t+1800001),start);
});
test('A fresh observation is retained without reissuing or rewriting history',()=>{
  const t=at+5*60000;
  const event={source:'mirror',type:'confirmed',verifiedAt:iso(at+60000)};
  const log=updateWeekly(start,dataset,feed(t,first,[event]),t);
  assert.deepEqual(log.days,['2026-12-31']);
  assert.deepEqual(log.forecasts,start.forecasts);
  assert.ok(!validWeeklyLog({...log,days:['bad']}));
  for(const patch of [{start:'2027-01-11'},{p:1.1},{latest:'bad'}])
    assert.ok(!validWeeklyLog({...log,forecasts:[{...log.forecasts[0],...patch}]}));
});
test('Score only first weekly issue after follow-up, exclude missing checks',()=>{
  const f=updateWeekly(start,dataset,feed(at+DAY,reply),at+DAY);
  const t=Date.parse('2027-01-12');
  const log=updateWeekly(f,dataset,feed(t,reply,[{source:'mirror',verifiedAt:'2027-01-08T05:00:00Z'}]),t);
  assert.equal(publishedWeeks(log,t-1)[0].y,null);
  const rows=publishedWeeks(log,t);
  assert.equal(rows.length,2);
  assert.equal(rows[0].at,start.forecasts[0].at);
  assert.equal(rows[0].y,1);assert.equal(rows[1].y,null);
  assert.equal(publishedWeeks({...log,days:[]},t)[0].y,0);
  assert.equal(publishedWeeks(start,t+WEEK)[0].y,null);
});
