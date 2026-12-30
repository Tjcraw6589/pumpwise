import assert from 'node:assert/strict';
import test from 'node:test';
import { ltWorkbookLink, LT_WORKBOOK_URL } from './sources/lt.ts';

test('only a single public Excel link in the LEA library is selected', () => {
  const a = '<a href="' + LT_WORKBOOK_URL + '">2026</a>';
  const base = 'https://ltenergagen.sharepoint.com/:x:/s/intra/';
  const b = "<a class='annual' href='" + base + "NEW_2027-key?web=1'>2027</a>";
  assert.equal(ltWorkbookLink(a + a), LT_WORKBOOK_URL);
  assert.equal(ltWorkbookLink(b), base + 'NEW_2027-key?download=1');
  assert.equal(ltWorkbookLink(a + b), undefined);
  assert.equal(ltWorkbookLink(a.replace('.com/', '.com.example.org/')), undefined);
  assert.equal(ltWorkbookLink(a.replace(':x:', ':w:')), undefined);
  assert.equal(ltWorkbookLink(a.replace('https:', 'http:')), undefined);
});
