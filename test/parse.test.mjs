import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePost } from '../lib/parse.mjs';

test('Pacific tomorrow at 4pm PST crosses to the next UTC day', () => {
  const [event] = parsePost({ id: '1', created_at: '2026-12-28T01:21:00Z', text: 'Reset lands tomorrow by 4pm PST.' });
  assert.equal(event.at, '2026-12-29T00:00:00.000Z');
  assert.equal(event.precision, 'before');
});

test('announcement without a clock time remains day only', () => {
  const [event] = parsePost({ id: '2', created_at: '2026-12-29T00:58:00Z', text: 'We reset again tomorrow.' });
  assert.equal(event.type, 'day');
  assert.equal(event.date, '2026-12-29');
  assert.equal(event.at, undefined);
});

test('completion without an explicit time does not put publication time on the calendar', () => {
  assert.deepEqual(parsePost({ id: '3', created_at: '2026-12-28T01:21:00Z', text: 'Reset landed.' }), []);
});

test('PT follows daylight saving time and rejects invalid local times', () => {
  const perDate = (text, created_at = '2026-07-07T08:00:00Z') => parsePost({ id: '5', created_at, text });
  assert.equal(perDate('Reset at 4pm PT.')[0].at, '2026-07-07T23:00:00.000Z');
  assert.equal(perDate('Reset at 4pm PT.', '2026-12-07T08:00:00Z')[0].at, '2026-12-08T00:00:00.000Z');
  assert.deepEqual(perDate('Reset at 2:30am PT.', '2026-03-08T09:00:00Z'), []);
  assert.deepEqual(perDate('Reset at 1:30am PT.', '2026-11-01T07:00:00Z'), []);
  assert.deepEqual(perDate('Reset by 13:67pm PST.'), []);
});

test('conditional, banked or explicitly denied resets do not create a countdown', () => {
  for (const text of ['Maybe a reset tomorrow.', 'No reset by 6pm PST.', 'Banked reset tomorrow by 4pm PT.', 'How about a reset tomorrow?']) {
    assert.deepEqual(parsePost({ id: '6', created_at: '2026-12-30T01:37:00Z', text }), []);
  }
});

test('a casual post creates no reset event', () => {
  assert.deepEqual(parsePost({ id: '4', created_at: '2026-12-30T00:00:00Z', text: 'Good morning.' }), []);
});

test('dates inferred from the posting day are distinguished from explicit dates',()=>{
  const post=text=>parsePost({id:'7',created_at:'2026-12-30T01:37:03Z',text})[0];
  const inferred=post('Reset by 6pm PST.');
  assert.equal(inferred.dateBasis,'post-day');
  assert.equal(inferred.at,'2026-12-30T02:00:00.000Z');
  assert.equal(post('Reset 2026-12-30 by 6pm PST.').at,'2026-12-31T02:00:00.000Z');
  assert.equal(post('Reset tomorrow by 6pm PST.').dateBasis,undefined);
});
