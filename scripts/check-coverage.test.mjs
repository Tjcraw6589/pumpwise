import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectCoverage } from './check-coverage.mjs';

const now = Date.UTC(2026, 11, 15, 22);
function feed(v) {
  const keys = 'wa nsw tas es fr mx pt si hr dk is' + (v === 6 ? ' qc it lt tw uk' : '');
  const regions = Object.fromEntries(keys.split(' ').map(id => [id, { status: 'live', stationCount: 1, updatedAt: new Date(now).toISOString() }]));
  return { v, generatedAt: new Date(now).toISOString(), regions };
}

test('each app version has its own regions', () => {
  for (const v of [5, 6]) assert.deepEqual(inspectCoverage('v' + v, feed(v), now), []);
});
test('a recent build can still contain a stalled region', () => {
  const m = feed(6);
  m.regions.lt.updatedAt = new Date(now - 12 * 3600000).toISOString();
  m.regions.it.updatedAt = new Date(now - 5 * 3600000).toISOString();
  assert.deepEqual(inspectCoverage('v6', m, now), ['lt delayed or invalid refresh ' + m.regions.lt.updatedAt]);
});
test('a missing or empty region fails even if other regions are live', () => {
  const m = feed(6);
  m.regions.es = { status: 'error', stationCount: 0 };
  m.regions.it.stationCount = 0;
  delete m.regions.tw;
  assert.deepEqual(inspectCoverage('v6', m, now), ['es error 0 stations', 'it live 0 stations', 'tw is missing']);
});
test('stale, malformed or mismatched feeds fail', () => {
  assert.ok(inspectCoverage('v5', feed(5), now + 61 * 60_000).length);
  assert.ok(inspectCoverage('v5', null, now).length);
  assert.ok(inspectCoverage('v5', feed(6), now).length);
});
