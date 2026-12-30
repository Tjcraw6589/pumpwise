import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkedEs, fetchEs, ES_MIN_STATIONS } from './sources/es.ts';

const now = new Date('2026-12-30T00:35:00Z');
const row = { Latitud: '39,211417', 'Longitud (WGS84)': '-1,539167', 'Precio Gasolina 95 E5': '1,299' };
const snapshot = { Fecha: '30/12/2026 01:00', ListaEESSPrecio: Array.from({ length: ES_MIN_STATIONS }, (_, i) => ({ ...row, IDEESS: String(i + 1) })) };
test('reject partial, future or stale snapshots even when HTTP succeeds', () => {
  assert.throws(() => checkedEs({ ...snapshot, ListaEESSPrecio: [] }, now), /incomplete/);
  for (const Fecha of ['30/12/2026 06:00', '29/12/2026 10:00', 'bad']) {
    assert.throws(() => checkedEs({ ...snapshot, Fecha }, now), /stale/);
  }
});
test('ministry outage falls back to the same station IDs, units and Madrid snapshot time', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
  const stations = await fetchEs(now, async () => snapshot);
  assert.equal(stations[0].id, 'es-1');
  assert.deepEqual(stations[0].prices.regular, { p: 129.9, at: '2026-12-30T00:00:00.000Z' });
});
