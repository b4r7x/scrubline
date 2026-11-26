// Run with `pnpm bench [part of a label]`; Node strips the types.
import { exec, execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, platform, tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { chromium, type Request } from 'playwright';
import { createServer } from 'vite';
import streams from '../streams.json' with { type: 'json' };
import { difference } from './difference.ts';
import { KINDS, kind } from './kind.ts';
import { opened } from './opened.ts';
import { report } from './report.ts';
import { summary } from './stats.ts';

type Kind = (typeof KINDS)[number];
type Summary = ReturnType<typeof summary>;
type BenchResult =
  | { first: number; total: number; longTasks: number; seconds: number; data: number[] }
  | { first: number; total: number; longTasks: number; frames: number };

declare global {
  interface Window {
    result?: BenchResult;
  }
}

const RUNS = 5;
// Download caps in bytes per second; -1 is no cap.
const NETWORKS = { unlimited: -1, '100 Mbps': 100e6 / 8, '20 Mbps': 20e6 / 8 };
const only = process.argv[2] ?? '';
// Async so the Vite server in this process can answer ffmpeg's requests; through the shell, as execFile with bare names added ~50 ms a run on macOS.
const shell = promisify(exec);

const server = await createServer({
  configFile: false,
  root: '.',
  publicDir: 'fixtures',
  logLevel: 'error',
});
await server.listen();
const origin = server.resolvedUrls!.local[0];
const browser = await chromium.launch();

async function measure(html: string, label: string, url: string, throughput: number) {
  const runs: { result: BenchResult; bytes: Record<Kind, number>; requests: Record<Kind, number> }[] = [];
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
    const count = (request: Request) => {
      if (request.resourceType() === 'fetch') {
        const of = kind(request.url());
        requests[of] += 1;
        sizes.push(request.sizes().then(({ responseBodySize }) => { bytes[of] += responseBodySize; }));
      }
    };
    // mediabunny's UrlSource aborts its fetch once it has read what it needs; when that beats the load's end, the request fails.
    page.on('requestfinished', count);
    page.on('requestfailed', count);
    await page.goto(`${origin}bench/${html}?url=${encodeURIComponent(url)}`);
    const result = await (await page.waitForFunction(() => window.result, undefined, { timeout: 0 })).jsonValue();
    await Promise.all(sizes);
    runs.push({ result: result!, bytes, requests });
    await context.close();
  }
  const over = (value: (run: (typeof runs)[number]) => number) => summary(runs.map(value));
  return {
    result: runs[0].result,
    metrics: {
      first: over((run) => run.result.first),
      total: over((run) => run.result.total),
      longTasks: over((run) => run.result.longTasks),
      bytes: Object.fromEntries(KINDS.map((k) => [k, over((run) => run.bytes[k])])) as Record<Kind, Summary>,
      requests: Object.fromEntries(KINDS.map((k) => [k, over((run) => run.requests[k])])) as Record<Kind, Summary>,
    },
  };
}

// The browser can't see ffmpeg's or ffprobe's requests: their logs name them, and each one's Content-Length is its size.
async function fetched(urls: string[]) {
  const bytes = { playlists: 0, init: 0, segments: 0 };
  const requests = { playlists: 0, init: 0, segments: 0 };
  await Promise.all(urls.map(async (url) => {
    const response = await fetch(url, { method: 'HEAD' });
    const length = response.headers.get('content-length');
    if (!response.ok || length === null) throw new Error(`No size for ${url}: HEAD ${response.status}`);
    const of = kind(url);
    bytes[of] += Number(length);
    requests[of] += 1;
  }));
  return { bytes, requests };
}

const results = [];
const thumbnails = [];
const backend = [];
const sprites = [];
const dir = mkdtempSync(join(tmpdir(), 'scrubline-bench-'));

for (const { label, url, rendition, video } of streams.filter((stream) => stream.label.includes(only))) {
  let data: number[] = [];
  let frames = 0;
  for (const html of ['index.html', 'thumbnails.html']) {
    for (const [network, throughput] of Object.entries(NETWORKS)) {
      const { result, metrics } = await measure(html, label, url, throughput);
      if ('data' in result) {
        data = result.data;
        const line = { seconds: result.seconds, ...metrics };
        console.log(label, network, JSON.stringify(line));
        results.push({ label, url, network, ...line });
      } else {
        frames = result.frames;
        const line = { frames: result.frames, ...metrics };
        console.log(label, 'thumbnails()', network, JSON.stringify(line));
        thumbnails.push({ label, url, network, ...line });
      }
    }
  }
  // The backend way, on the rendition peaks() decodes: ffmpeg to a 16-bit WAV, cut at the cheapest video's first frame, then audiowaveform, as fixtures/generate.sh does.
  const input = new URL(rendition, origin).href;
  const reference = new URL(video, origin).href;
  const times = [];
  let log = '';
  let probed = '';
  for (let i = 0; i < RUNS; i++) {
    const started = performance.now();
    const { stdout: start, stderr } = await shell(`ffprobe -loglevel verbose -select_streams v:0 -show_entries stream=start_time -of csv=p=0 "${reference}"`);
    probed = stderr;
    ({ stderr: log } = await shell(`ffmpeg -loglevel verbose -y -copyts -i "${input}" -map 0:a -af "atrim=start=${start.split('\n')[0].trim()}" -c:a pcm_s16le ${dir}/peaks.wav`));
    await shell(`audiowaveform -q -i ${dir}/peaks.wav -o ${dir}/peaks.json -z 480 -b 16`);
    times.push(performance.now() - started);
  }
  const line = {
    total: summary(times),
    ...(await fetched([input, ...opened(log), reference, ...opened(probed)])),
    difference: difference(data, JSON.parse(readFileSync(`${dir}/peaks.json`, 'utf8')).data),
  };
  console.log(label, 'ffmpeg + audiowaveform', JSON.stringify(line));
  backend.push({ label, ...line });

  // The backend way to the frames thumbnails() decodes: only the keyframes decoded, the one at each segment start kept, and tiled into one JPEG.
  const playlist = await fetch(reference);
  if (!playlist.ok) throw new Error(`No segment length for ${reference}: GET ${playlist.status}`);
  const segment = (await playlist.text()).match(/#EXTINF:([0-9.]+)/)![1];
  const filter = `select='lt(mod(t-start_t+0.05\\,${segment})\\,0.1)',showinfo,tile=10x${Math.ceil(frames / 10)}`;
  const spriteTimes = [];
  let spriteLog = '';
  for (let i = 0; i < RUNS; i++) {
    const started = performance.now();
    ({ stderr: spriteLog } = await shell(`ffmpeg -loglevel verbose -y -skip_frame nokey -i "${reference}" -map 0:v:0 -vf "${filter}" -fps_mode passthrough -frames:v 1 ${dir}/sprite.jpg`));
    spriteTimes.push(performance.now() - started);
  }
  const spriteLine = {
    frames: [frames, [...spriteLog.matchAll(/Parsed_showinfo[^\n]*pts_time:/g)].length],
    total: summary(spriteTimes),
    ...(await fetched([reference, ...opened(spriteLog)])),
  };
  console.log(label, 'ffmpeg sprite', JSON.stringify(spriteLine));
  sprites.push({ label, ...spriteLine });
}

// A full run is kept; a run of some streams only prints.
if (only === '') {
  const commit = execSync('git describe --always --dirty').toString().trim();
  const date = new Date().toISOString().slice(0, 10);
  mkdirSync('bench/results', { recursive: true });
  const file = `bench/results/${date}-${commit}.json`;
  const run = { commit, date, browser: `Chromium ${browser.version()}`, machine: `${cpus()[0].model}, ${platform()}`, headless: true, runs: RUNS, results, thumbnails, backend, sprites };
  writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
  writeFileSync('docs/benchmarks.md', report(run));
  console.log('wrote', file, 'and docs/benchmarks.md');
}

await browser.close();
await server.close();
rmSync(dir, { recursive: true });
