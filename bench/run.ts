// Run with `pnpm bench [part of a label]`. Node strips the types; tsc skips this file, as there's no @types/node.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import streams from '../streams.json' with { type: 'json' };
import { summary } from './stats.ts';

const RUNS = 5;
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
  const first: number[] = [];
  const total: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    // A new context starts with an empty HTTP cache.
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      console.error(label, error);
      process.exit(1);
    });
    await page.goto(`${origin}bench/index.html?url=${encodeURIComponent(url)}`);
    const result = await (await page.waitForFunction(() => window.result, undefined, { timeout: 0 })).jsonValue();
    first.push(result!.first);
    total.push(result!.total);
    await context.close();
  }
  console.log(label, JSON.stringify({ first: summary(first), total: summary(total) }));
}

await browser.close();
await server.close();
