// Only these markets are in the existing rollout. Taiwan needs a separate
// availability decision. Look up public listings, never App Store Connect.
export const markets = Object.freeze({ uk: 'gb', qc: 'ca', it: 'it', lt: 'lt' });
const appId = 6828174153;

export async function releasedMarkets(request = fetch) {
  const live = new Set();
  await Promise.all(Object.entries(markets).map(async ([id, country]) => {
    try {
      const response = await request('https://itunes.apple.com/lookup?id=' + appId + '&country=' + country,
        { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return;
      const app = (await response.json()).results.find(x => x.trackId === appId && x.wrapperType === 'software');
      if (!app || !/^\d+\.\d+(?:\.\d+)?$/.test(app.version)) return;
      const [major, minor] = app.version.split('.').map(Number);
      if (major > 1 || (major === 1 && minor >= 4)) live.add(id);
    } catch {
      // A missing or invalid response just omits this market for one build.
    }
  }));
  return live;
}
