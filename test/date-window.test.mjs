import test from 'node:test';
import assert from 'node:assert/strict';
import {pacificBounds,localSpan} from '../public/date-window.js';
import {dayKey,hm} from '../public/ui.js';

const pacific='America/Los_Angeles';
test('A Pacific date spans New Year in Tokyo without inventing an ETA',()=>{
  const bounds=pacificBounds('2026-12-31');
  assert.equal(bounds.start,Date.parse('2026-12-31T08:00:00Z'));
  assert.equal(bounds.end,Date.parse('2027-01-01T08:00:00Z'));
  assert.equal(localSpan(bounds,'Asia/Tokyo',x=>x),'2026-12-31 17:00 – 2027-01-01 16:59');
  assert.equal(localSpan(bounds,'Asia/Kathmandu',x=>x),'2026-12-31 13:45 – 2027-01-01 13:44');
});
test('Civil days at the two Pacific clock changes last 23 and 25 hours',()=>{
  for(const [day,hours] of [['2027-03-14',23],['2027-11-07',25]]){
    const {start,end}=pacificBounds(day);
    assert.equal(end-start,hours*3600000);
    assert.equal(hm(start,pacific),'00:00');
    assert.equal(dayKey(end-1,pacific),day);
    assert.equal(hm(end-1,pacific),'23:59');
  }
  const {start}=pacificBounds('2027-03-14');
  assert.equal(hm(start+2*3600000,pacific),'03:00');
});
test('Malformed and impossible dates do not produce windows',()=>{
  for(const s of ['2027-02-29','2026-13-10','2026-12-31T00:00:00Z','bad',null])
    assert.equal(pacificBounds(s),null);
});
