import test from 'node:test';
import assert from 'node:assert/strict';
import { upcoming, resetStamp } from '../public/reset.js';

const pacific = 'America/Los_Angeles';
const timed = (at, precision = 'at') => ({ type: 'deadline', at, precision });
const dayOnly = date => ({ type: 'day', date, precision: 'day', eventZone: pacific });

test('only the nearest unconfirmed reset strictly in the future is shown', () => {
  const now = Date.parse('2026-12-30T02:00:00Z');
  const skipped = [
    timed('2026-12-29T20:00:00Z'),
    timed('2026-12-30T02:00:00Z'),
    { type: 'confirmed', at: '2026-12-30T02:10:00Z' },
    { ...timed('2026-12-30T02:15:00Z', 'before'), verifiedAt: '2026-12-30T01:58:00Z' }
  ];
  const next = timed('2026-12-30T02:30:00Z');
  assert.deepEqual(upcoming([timed('2026-12-31T00:00:00Z'), ...skipped, next], now), next);
  assert.equal(upcoming(skipped, now), undefined);
  assert.deepEqual(resetStamp(upcoming([], now), 'Asia/Shanghai'), { date: '', time: '待预告' });
});

test('a date-only reset stays visible until Pacific midnight and keeps its original date', () => {
  const today = dayOnly('2026-12-30');
  const later = timed('2026-12-31T09:00:00Z');
  const midnight = Date.parse('2026-12-31T08:00:00Z');
  const list = [later, dayOnly('2027-01-02'), today];
  assert.deepEqual(upcoming(list, midnight - 1), today);
  assert.deepEqual(upcoming(list, midnight), later);
  assert.deepEqual(resetStamp(today, 'Asia/Tokyo'), { date: '12/30 PT', time: '时间待定' });
});

test('a precise announcement takes priority on the same Pacific calendar day', () => {
  const exact = timed('2027-01-01T04:00:00Z');
  const now = Date.parse('2026-12-30T23:00:00Z');
  assert.deepEqual(upcoming([dayOnly('2026-12-31'), exact], now), exact);
});

test('city labels preserve the reset deadline across New Year', () => {
  const reset = timed('2026-12-31T16:00:00Z', 'before');
  assert.deepEqual(resetStamp(reset, pacific), { date: '12/31', time: '08:00 前' });
  assert.deepEqual(resetStamp(reset, 'Asia/Shanghai'), { date: '01/01', time: '00:00 前' });
});

test('city labels use the UTC offset at reset time across the spring DST gap', () => {
  assert.deepEqual(resetStamp(timed('2026-03-08T09:59:00Z'), pacific), { date: '03/08', time: '01:59' });
  assert.deepEqual(resetStamp(timed('2026-03-08T10:00:00Z', 'around'), pacific), { date: '03/08', time: '03:00 左右' });
});

test('latest Tibo deadline is retained after its time until confirmation or replacement', () => {
  const now=Date.parse('2026-12-30T03:58Z');
  const earlier={...timed('2026-12-29T00:00Z'),source:'mirror',postedAt:'2026-12-28T23:03Z'};
  const dec30={...timed('2026-12-30T02:00Z','before'),source:'mirror',postedAt:'2026-12-30T01:37:03Z'};
  assert.equal(upcoming([earlier,dec30],now),dec30);
  assert.deepEqual(resetStamp(dec30,pacific),{date:'12/29',time:'18:00 前'});
  assert.deepEqual(resetStamp(dec30,'Asia/Hong_Kong'),{date:'12/30',time:'10:00 前'});
  assert.deepEqual(resetStamp(dec30,'Asia/Kathmandu'),{date:'12/30',time:'07:45 前'});
  assert.equal(upcoming([earlier,{...dec30,verifiedAt:'2026-12-30T02:12Z'}],now),undefined);
  const newer={...timed('2026-12-31T03:00Z'),source:'mirror',postedAt:'2026-12-30T03:45Z'};
  assert.equal(upcoming([earlier,dec30,newer],now),newer);
});

test('Tokyo sees Dec 30 for a Dec 29 PST deadline and Dec 31 for Dec 30 PST',()=>{
  const deadline=(d)=>({type:'deadline',at:'2026-12-'+d+'T18:00:00-08:00',precision:'before'});
  assert.deepEqual(resetStamp(deadline('29'),'Asia/Tokyo'),{date:'12/30',time:'11:00 前'});
  assert.deepEqual(resetStamp(deadline('30'),'Asia/Tokyo'),{date:'12/31',time:'11:00 前'});
});
