import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMirror,archiveDay} from '../lib/mirror.mjs';
import {historyEntries,historyGrid} from '../public/history.js';

const id='2138086935554113935',date='2026-12-30';
const day=archiveDay(id,date);
const at='2026-12-30T01:48:51Z';
const observed={id:day.id,type:'deadline',source:'mirror',verifiedAt:at,at:'2026-12-30T02:00:00Z'};
const now=Date.parse('2026-12-31T00:00:00Z');

test('Date-only archives do not invent a time and require valid global reset records',()=>{
  const row={id,date,group:'reset',scope:'global',type:'reset',source:'archive',url:day.tweetUrl};
  const feed={fetched_at:new Date(now).toISOString(),events:[row],tweets:[]};
  const data=parseMirror(feed);
  assert.deepEqual(data.archive,[day]);
  assert.equal(data.archive[0].at,undefined);
  assert.equal(data.events.length,0);
  for(const patch of [{date:'2026-02-30'},{scope:'personal'},{preview:true},{confirmed:false},
    {banked_grant:true},{group:'news'},{url:'https://x.com/other/status/'+id},{date:'2027-01-01'}]){
    assert.throws(()=>parseMirror({...feed,events:[{...row,...patch}]}));
  }
});
test('The same reset moves between Tokyo and LA by observation time, archive fallback stays fixed',()=>{
  const early=archiveDay('2137714741552595054',date);
  const old=archiveDay('2112432076767289678','2026-10-20');
  const events=[{...observed,previewUrl:early.tweetUrl},{...observed,id:'m',source:'manual'},
    {...observed,id:'future',verifiedAt:'2027-01-01T00:00:00Z'},{...observed,id:'pending',verifiedAt:null}];
  for(const [zone,key] of [['Asia/Tokyo',date],['America/Los_Angeles','2026-12-29']]){
    const days=historyEntries(events,[day,early,old,old],zone,now);
    assert.equal(days.size,2);
    assert.deepEqual(days.get(key),[events[0]]);
    assert.deepEqual(days.get(old.date),[old]);
  }
});
test('Multiple observations from different posts on the same day count separately',()=>{
  const days=historyEntries([observed,{...observed,id:'second'}],[],'UTC',now);
  const grid=historyGrid(days,'2026-12-31','90');
  assert.equal(grid.total,2);assert.equal(grid.measured,2);
  assert.equal(grid.cells.find(c=>c.day===date).kind,'multi');
  assert.equal(grid.cells.filter(c=>c.kind!=='pad').length,90);
});
test('Calendar weeks are Monday first across DST, leap days and year boundaries',()=>{
  for(const [period,n] of [['365',365],['2024',366],['2026',365],['90',90]]){
    const g=historyGrid(new Map([[date,[day]]]),date,period);
    const range=g.cells.filter(c=>c.kind!=='pad');
    assert.equal(new Date(g.cells[0].day).getUTCDay(),1);
    assert.equal(g.cells.length,7*g.weeks);
    assert.equal(range.length,n);assert.equal(new Set(range.map(c=>c.day)).size,n);
    assert.equal(range[0].day,g.from);assert.equal(range.at(-1).day,g.to);
    if(period==='2026'){
      assert.equal(g.cells.find(c=>c.day===date).kind,'archived');
      assert.equal(range.at(-1).kind,'future');assert.equal(range[0].kind,'unknown');
    }
  }
});
