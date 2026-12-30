// Read only. Run with node scripts/check-coverage.mjs from any checkout.
import { pathToFileURL } from 'node:url';
import { CHECK_MINUTES } from './prices-site/pages.mjs';

const v5 = ['wa', 'nsw', 'tas', 'es', 'fr', 'mx', 'pt', 'si', 'hr', 'dk', 'is'];
const expected = { v5, v6: [...v5, 'qc', 'it', 'lt', 'tw', 'uk'] };

export function inspectCoverage(version, meta, now = Date.now()) {
  if (!Object.hasOwn(expected, version)) throw new Error('Unknown feed version');
  const issues = [];
  if (meta?.v !== Number(version.slice(1))) issues.push('Unexpected feed version');
  const age = now - Date.parse(meta?.generatedAt);
  if (!Number.isFinite(age) || age > 60 * 60_000 || age < -5 * 60_000)
    issues.push('Invalid timestamp or feed more than one hour old');
  for (const key of expected[version]) {
    const region = meta?.regions?.[key];
    if (!region) issues.push(key + ' is missing');
    else if (region.status !== 'live' || !Number.isInteger(region.stationCount) || region.stationCount < 1)
      issues.push([key, region.status, region.stationCount, 'stations'].join(' '));
    else {
      const minutes = (now - Date.parse(region.updatedAt)) / 60000;
      if (!Number.isFinite(minutes) || minutes < -5 || minutes > Math.max(60, 2 * CHECK_MINUTES[key]))
        issues.push(key + ' delayed or invalid refresh ' + region.updatedAt);
    }
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const version of Object.keys(expected)) {
    try {
      const url = 'https://pumpwiseapp.com/data/' + version + '/meta.json';
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const meta = await res.json();
      const issues = inspectCoverage(version, meta);
      console.log(version, meta.generatedAt, meta.stationCount, 'stations');
      for (const issue of issues) console.error(version, issue);
      if (issues.length) process.exitCode = 1;
    } catch (error) {
      console.error(version, error.message);
      process.exitCode = 1;
    }
  }
}
