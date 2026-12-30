import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMirror, parseMirror } from '../lib/mirror.mjs';

const earlier = '2137714741552595054';
const update = '2138086935554113935';
const post = (id, text, at) => ({ id, url: 'https://x.com/thsottiaux/status/' + id, text, at });
const row = (id, summary, extra) => ({
  id, url: 'https://x.com/thsottiaux/status/' + id, group: 'reset', summary,
  announcement_state: 'announced', ...extra
});
const feed = { fetched_at: '2026-12-30T03:24:12.000Z', tweets: [], events: [] };

test('a later time refines an earlier Pacific date, without trusting a preview observation', () => {
  const { events } = parseMirror({
    ...feed,
    tweets: [
      post(earlier, 'Tomorrow we reset.', '2026-12-29T00:58:05Z'),
      post(update, 'It will be propagated by 6pm PST.', '2026-12-30T01:37:03Z')
    ],
    events: [row(earlier, '', { preview: true, observed_at: '2026-12-30T01:48:51Z', source: 'operator-observed', observation_result: 'reset_observed' })]
  });
  assert.equal(events.length, 1);
  assert.ok(events[0].previewUrl.endsWith(earlier));
  assert.equal(events[0].at, '2026-12-30T02:00:00.000Z');
  assert.equal(events[0].verifiedAt, undefined);
});

test('when the archive reuses announced_at, the relative day still uses the original post', () => {
  const observed = '2026-12-28T00:02:32.000Z';
  const { events: [event] } = parseMirror({
    ...feed, events: [row('2136995950824673692', 'Reset tomorrow by 4pm PST.', {
      source: 'operator-observed', observation_result: 'reset_observed',
      observed_at: observed, announced_at: observed
    })]
  });
  assert.equal(event.postedAt.slice(0, 10), '2026-12-27');
  assert.equal(event.at, '2026-12-28T00:00:00.000Z');
  assert.equal(event.verifiedAt, observed);
});

test('only accept Tibo source links, reject wrong profile, and avoid importing unrelated events', () => {
  const tweet = post(update, 'Reset by 6pm PST.', '2026-12-30T01:37:03Z');
  assert.throws(() => parseMirror({ ...feed, tweets: [{ ...tweet, url: 'https://example.org/' }] }));
  assert.throws(() => parseMirror({ ...feed, profile: { handle: 'another' }, tweets: [tweet] }));
  assert.throws(() => parseMirror({ ...feed, tweets: [tweet], events: [row(update, '', { group: 'credits' })] }));
  assert.throws(() => parseMirror({ ...feed, events: [row(update, 'Reset completed.', { announced_at: tweet.at })] }));
});

test('upstream cooldown is returned in milliseconds', async () => {
  const fetcher = async () => new Response('', { status: 429, headers: { 'retry-after': '720' } });
  await assert.rejects(fetchMirror({ fetcher }), { status: 429, retryAfter: 720000 });
});

test('a uniquely matched preview measurement preserves both the time and deadline',()=>{
  const preview={preview:true,source:'operator-observed',observation_result:'reset_observed',scope:'global',observed_at:'2026-12-30T01:48:51Z'};
  const pair=(extra={})=>parseMirror({...feed,
    tweets:[post(earlier,'We will reset again tomorrow','2026-12-29T00:58:05Z'),
      post(update,'Will be propagated by 6pm PST.','2026-12-30T01:37:03Z')],
    events:[row(earlier,'',{...preview,...extra}),row(update,'',{scope:'global',preview:false})]
  }).events[0];
  assert.equal(pair().at,'2026-12-30T02:00:00.000Z');
  assert.equal(pair().verifiedAt,'2026-12-30T01:48:51.000Z');
  assert.equal(pair().observedVia,'preview');
  for(const extra of [{scope:'plus'},{observed_at:'2026-12-30T01:21:00Z'},{observed_at:'2026-12-30T02:08:00Z'},{observation_result:'unknown'}])
    assert.equal(pair(extra).verifiedAt,undefined);
});
