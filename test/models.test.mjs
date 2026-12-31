import test from 'node:test';
import assert from 'node:assert/strict';
import {dataset} from '../scripts/dataset.mjs';
import {activePosts,collectPosts,postSignal} from '../lib/signals.mjs';
import {experiment,models,predict,modelCsv,loss} from '../lib/models.mjs';
import {validLog,recorded} from '../lib/performance.mjs';
import {appendSnapshot} from '../lib/record.mjs';
import {parseMirror} from '../lib/mirror.mjs';

const report=experiment(dataset);
const id='2138509638547222619',url='https://x.com/thsottiaux/status/'+id;
const now=Date.parse('2026-12-31T10:01:00Z'),time=ms=>new Date(ms).toISOString();
const post={id,url,text:'Tomorrow = Reset',at:'2026-12-31T05:36:44.074Z'};
const event={id,url,group:'reset',announcement_state:'announced',scope:'global'};
const feed={fetched_at:time(now-30000),tweets:[post],events:[event]};
const raw={updated_at:time(now-60000),probabilities:{rounded_24h:50,rounded_48h:75,model_24h:11,model_48h:21}};

test('Only verified original X posts, deduplicated and timestamped by the post ID',()=>{
  const row={...post,published_at:post.at,source_channel:'x',post_verification:'agent_direct_view',
    first_seen_at:time(now),revision_count:0};
  const posts=collectPosts([row,row,{...row,id:'1'},{...row,revision_count:1,text:'reset landed'}]);
  assert.equal(posts.count,1);assert.equal(posts.signals[0].day,'2026-12-31');
  for(const bad of [{source_channel:'timeline'},{revision_count:2},{url:'https://x.com/other/status/'+id},
    {published_at:time(now)},{first_seen_at:null},{post_verification:'third_party'}])
    assert.throws(()=>collectPosts([{...row,...bad}]));
  assert.equal(postSignal({...post,text:'A banked reset tomorrow'}),null);
  for(const text of ['No reset tomorrow','Maybe a reset tomorrow?','Reset landed by 2pm PST'])
    assert.equal(postSignal({...post,text}).day??postSignal({...post,text}).until,undefined);
});

test('Delayed, expired and already observed signals cannot become advance notices',()=>{
  const cue={...postSignal(post),seen:time(now)};
  assert.equal(activePosts([cue],now).mention,null);
  assert.equal(activePosts([cue],now,true).advance,cue);
  assert.equal(activePosts([cue],Date.parse(cue.at),true).mention,null);
  assert.equal(activePosts([cue],now+1).advance,cue);
  assert.equal(activePosts([cue],now+1,false,now-1).advance,null);
  assert.equal(activePosts([{...cue,day:null,until:time(now)}],now+1).advance,null);
  assert.equal(activePosts([cue],Date.parse(cue.at)+36*3600000).mention,null);
});

test('Same cutoffs across candidates, selected before the later test and no unresolved days',()=>{
  assert.equal(report.selected,'decay');
  for(const [i,n] of [59,58].entries()){
    const {rows,hours,validation,scores}=report.results[i];
    assert.equal(rows.length,n);assert.equal(validation.n,241-i);
    assert.ok(Date.parse(validation.end)+hours*3600000<=Date.parse(report.split));
    assert.equal(rows[0].at,'2026-11-01T09:00:00.000Z');
    assert.ok(Date.parse(rows.at(-1).at)+hours*3600000<Date.parse('2026-12-31'));
    assert.equal(rows.filter(r=>r.cues.mention).length,14);
    assert.equal(rows.filter(r=>r.cues.advance).length,4);
    assert.equal(rows.filter(r=>r.y).length,i?12:9);
    assert.equal(scores.mention.toFixed(4),i?'0.1989':'0.1185');
    assert.equal(scores.decay.toFixed(4),i?'0.2170':'0.1404');
    assert.equal(scores.weekday.toFixed(4),i?'0.1679':'0.1297');
    for(const k of models){
      assert.equal(scores[k],loss(rows,k));
      for(const [j,r] of rows.entries()){
        assert.ok(r[k]>=0&&r[k]<=1);
        if(i)assert.ok(r[k]>=report.results[0].rows[j][k]);
      }
    }
    const csv=modelCsv(report.results[i],report.selected).split('\r\n');
    assert.equal(csv.length,n+1);assert.ok(csv.every(s=>s.split(',').length===csv[0].split(',').length));
  }
});

test('Changing future outcomes and posts cannot change earlier forecasts or selection',()=>{
  const before='2026-12-15';
  const alt=experiment({...dataset,days:dataset.days.filter(d=>d<before),
    observations:dataset.observations.filter(s=>s<before),
    posts:{...dataset.posts,signals:dataset.posts.signals.filter(s=>s.at<before)}});
  assert.equal(alt.selected,report.selected);
  for(const [i,res] of report.results.entries()){
    const prefix=rs=>rs.filter(r=>r.at<before).map(({y,...r})=>r);
    assert.deepEqual(alt.results[i].validation,res.validation);
    assert.deepEqual(prefix(alt.results[i].rows),prefix(res.rows));
  }
});
test('Missing intraday times exclude ambiguous windows, independent of outcome',()=>{
  const modified=experiment({...dataset,observations:dataset.observations.filter(d=>!d.startsWith('2026-12-03'))});
  assert.equal(modified.results[0].rows.length,57);
  assert.equal(modified.results[1].rows.length,55);
});
test('Live hybrid uses a real post, falls back to history without it, hides stale signals',()=>{
  const data=parseMirror(feed);
  const sample=predict(dataset,report,data,now);
  assert.equal(sample.post,id);assert.ok(sample.odds[0]>sample.base[0]);assert.ok(sample.odds[1]>=sample.odds[0]);
  const quiet=predict(dataset,report,{...data,signals:[]},now);
  assert.deepEqual(quiet.odds,quiet.base);
  for(const bad of [{stale:true},{signals:null},{fetchedAt:time(now+1)},{fetchedAt:time(now-1800001)}])
    assert.equal(predict(dataset,report,{...data,...bad},now),null);
});
test('Paired daily experiment starts at capture and never backfills existing receipts',()=>{
  const old=appendSnapshot(null,raw,feed,now);
  assert.deepEqual(appendSnapshot(old,raw,feed,now,dataset),old);
  assert.deepEqual(recorded(old,24,now,true),[]);
  const log=appendSnapshot(null,raw,feed,now,dataset);
  assert.equal(log.forecasts[0].trial.post,id);
  log.checks.push(time(now+3*86400000));
  log.observations.push(time(now-1));
  assert.equal(recorded(log,24,now+3*86400000)[0].y,1);
  assert.equal(recorded(log,24,now+3*86400000,true)[0].y,0);
  log.forecasts[0].trial.odds=[.8,.7];
  assert.equal(validLog(log),false);
});
