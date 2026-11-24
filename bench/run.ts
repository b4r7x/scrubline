// Run with `pnpm bench [part of a label]`. Node strips the types; tsc skips this file, as there's no @types/node.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import streams from '../streams.json' with { type: 'json' };
import { KINDS, kind } from './kind.ts';
import { summary } from './stats.ts';

const RUNS = 5;
// Download caps in bytes per second; -1 is no cap.
const NETWORKS = { unlimited: -1, '100 Mbps': 100e6 / 8, '20 Mbps': 20e6 / 8 };
const only = process.argv[2] ?? '';

const server = await createServer({
  configFile: false,
  root: '.',
  publicDir: 'fixtures',
  logLevel: 'error',
});
await server.listen();
const origin = server.resolvedUrls!.local[0];
const browser = await chromium.launch();

for (const { label, url } of streams.filter((stream) => stream.label.includes(only))) {
  for (const [network, throughput] of Object.entries(NETWORKS)) {
    const runs = [];
    for (let run = 0; run < RUNS; run++) {
      // A new context starts with an empty HTTP cache.
      const context = await browser.newContext();
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditionsByRule', {
        matchedNetworkConditions: [{ urlPattern: '', latency: 0, downloadThroughput: throughput, uploadThroughput: -1 }],
      });
      page.on('pageerror', (error) => {
        console.error(label, error);
        process.exit(1);
      });
      const bytes = { playlists: 0, init: 0, segments: 0 };
      const requests = { playlists: 0, init: 0, segments: 0 };
      const sizes: Promise<void>[] = [];
      // The stream's fetches only: the page and its modules load as a document and scripts.
      const count = (request) => {
        if (request.resourceType() === 'fetch') {
          const of = kind(request.url());
          requests[of] += 1;
          sizes.push(request.sizes().then(({ responseBodySize }) => { bytes[of] += responseBodySize; }));
        }
      };
      // mediabunny's UrlSource aborts its fetch once it has read what it needs; when that beats the load's end, the request fails.
      page.on('requestfinished', count);
      page.on('requestfailed', count);
      await page.goto(`${origin}bench/index.html?url=${encodeURIComponent(url)}`);
      const result = await (await page.waitForFunction(() => window.result, undefined, { timeout: 0 })).jsonValue();
      await Promise.all(sizes);
      runs.push({ first: result!.first, total: result!.total, longTasks: result!.longTasks, bytes, requests });
      await context.close();
    }
    const over = (value: (run: (typeof runs)[number]) => number) => summary(runs.map(value));
    console.log(label, network, JSON.stringify({
      first: over((run) => run.first),
      total: over((run) => run.total),
      longTasks: over((run) => run.longTasks),
      bytes: Object.fromEntries(KINDS.map((k) => [k, over((run) => run.bytes[k])])),
      requests: Object.fromEntries(KINDS.map((k) => [k, over((run) => run.requests[k])])),
    }));
  }
}

await browser.close();
await server.close();
