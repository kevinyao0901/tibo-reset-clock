import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {bundle} from '../packaging/assemble.mjs';
import {parseMirror} from '../lib/mirror.mjs';
import {updateWeekly,validWeeklyLog} from '../lib/weekly.mjs';
import {dataset} from '../scripts/dataset.mjs';

const earlier='2137714741552595054',latest='2138086935554113935';
const post=(id,text)=>({id,text,url:'https://x.com/thsottiaux/status/'+id});
const feed={
  fetched_at:'2027-01-01T02:00:00.000Z',events:[],
  tweets:[post(earlier,'Tomorrow we reset.'),post(latest,'Happy new year!'),
    {...post('2138805081932001443','ignored'),url:'https://x.com/unrelated/status/2138805081932001443'}]
};
test('Local reader includes unrelated replies from Tibo, ignores other profiles and orders by post ID',()=>{
  const data=parseMirror(feed);
  assert.deepEqual(data.recentPosts.map(x=>x.id),[latest,earlier]);
  assert.equal(data.latestPost,latest);
  assert.equal(data.recentPosts[0].text,'Happy new year!');
  assert.ok(data.events.every(e=>e.id!=='x-'+latest));
});
test('An empty device can calculate a weekly forecast and retain it without a server log',()=>{
  const fresh=parseMirror(feed),now=Date.parse(fresh.fetchedAt)+100;
  const saved=updateWeekly(undefined,dataset,fresh,now);
  assert.ok(validWeeklyLog(saved));
  assert.equal(saved.forecasts[0].start,'2027-01-04');
  assert.equal(saved.forecasts[0].latest,latest);
  assert.equal(updateWeekly(saved,dataset,fresh,now),saved);
  const next=parseMirror({...feed,tweets:[...feed.tweets,post('2138805081932001443','Happy new year!')],fetched_at:'2027-01-01T02:10:00.000Z'});
  const updated=updateWeekly(saved,dataset,next,now+600000);
  assert.equal(updated.forecasts.length,2);
  assert.deepEqual(updated.forecasts[0],saved.forecasts[0]);
  assert.equal(updated.forecasts[1].reason,'post');
});
test('Installed app includes local scripts, history and forecast inputs, without remote scripts or a published forecast',t=>{
  const dir=mkdtempSync(join(tmpdir(),'tibo-bundle-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  bundle(dir);
  const names=readdirSync(dir,{recursive:true});
  assert.ok(!names.some(p=>/weekly-log|forecast-log|\.mjs|\.p12|\.dpapi|\.keystore|^sw.js/.test(p)));
  for(const file of ['seed.json','replay.json','lib/mirror.js','device.js','lib/weekly.js','tibo.png','earth-night.jpg','land.json'])
    assert.ok(existsSync(join(dir,file)),file);
  const html=readFileSync(join(dir,'index.html'),'utf8');
  assert.match(html,/data-runtime="local"/);
  assert.match(html,/connect-src 'self' blob: https:\/\/codex-reset\.com\/api\/feed;/);
  assert.doesNotMatch(html,/<script[^>]*src="https?/);
  for(const [,p] of html.matchAll(/(?:src|href)="\/([^"?#]+)/g))assert.ok(existsSync(join(dir,p)),p);
  for(const js of names.filter(p=>p.endsWith('.js'))){
    const file=join(dir,js);
    for(const [,dep] of readFileSync(file,'utf8').matchAll(/from\s+['"](\.[^'"]+)['"]/g))
      assert.ok(existsSync(resolve(dirname(file),dep.split('?')[0])),js+' needs '+dep);
  }
});
