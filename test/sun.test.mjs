import test from 'node:test';
import assert from 'node:assert/strict';
import { subsolar } from '../public/sun.js';

test('solar latitude crosses the equator and reaches both tropics', () => {
  // UTC times from https://aa.usno.navy.mil/api/seasons?year=2026
  for (const [utc, latitude] of [
    ['2026-03-20T14:46Z', 0], ['2026-06-21T08:24Z', 23.44],
    ['2026-09-23T00:05Z', 0], ['2026-12-21T20:50Z', -23.44]
  ]) {
    assert.ok(Math.abs(subsolar(Date.parse(utc)).lat - latitude) < 0.03, utc);
  }
});

test('apparent noon travels west from Asia to the Americas and wraps at the date line', () => {
  const longitude = hour => subsolar(Date.UTC(2026, 2, 20, hour)).lon;
  assert.ok(Math.abs(longitude(4) - 122) < 0.5);
  assert.ok(Math.abs(longitude(20) + 118) < 0.5);
  assert.ok(longitude(0) < -177 && longitude(0) >= -180);
  assert.ok(longitude(1) > 165 && longitude(1) < 180);
});
