import { beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { rewrite } from '../../core/hls/rewrite.fixture.ts';
import { createThumbnails } from './create.ts';
import type { Thumbnails } from '../types.ts';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';

let container: HTMLElement;

beforeEach(async () => {
  // Nothing cached from an earlier test.
  await new Promise((resolve) => (indexedDB.deleteDatabase('scrubline-strips').onsuccess = resolve));
  document.body.innerHTML = '<div style="width: 400px"></div>';
  container = document.querySelector('div')!;
});

test('draws as many 160 px frames as its width takes, each the moment at its left edge', async () => {
  const strip = createThumbnails({ container, url });
  expect(container.clientHeight).toBe(0);
  const canvas = container.querySelector('canvas')!;
  const atLoad = await new Promise((resolve) => strip.addEventListener('load', () => resolve(canvas.toDataURL())));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  expect(canvas.toDataURL()).toBe(atLoad);
});

test("draws at the screen's pixel density", async () => {
  vi.stubGlobal('devicePixelRatio', 2);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  const canvas = container.querySelector('canvas')!;

  expect([canvas.width, canvas.height]).toEqual([800, 180]);
  // This screen has a pixel per CSS pixel, so it shows the drawing scaled back down, a little off along edges: its frames were scaled up from the stream's 160 px.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails', { comparatorOptions: { threshold: 0.2 } });
});

test('has a canvas pixel per screen pixel in a container a fraction of a pixel wide, and draws it once', async () => {
  vi.stubGlobal('devicePixelRatio', 2);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  container.style.width = '300.5px';
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: own + url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  // Longer than the strip waits for its width to settle.
  await new Promise((resolve) => setTimeout(resolve, 400));
  // Round-trips Playwright so every request event lands before the read.
  await page.screenshot({ save: false });

  expect(container.querySelector('canvas')!.width).toBe(601);
  expect((await commands.recordedFetches(own)).filter((path) => path === url)).toHaveLength(1);
});

test('has a canvas pixel per screen pixel once a transform it was made under ends', async () => {
  // Like a dialog that scales in as it opens: nothing resizes the strip when the transform ends.
  container.style.transform = 'scale(0.5)';
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  // Longer than the strip waits after its first frame changed its height.
  await new Promise((resolve) => setTimeout(resolve, 400));

  container.style.transform = '';

  expect(container.querySelector('canvas')!.width).toBe(400);
});

test('puts each frame at its moment and fills its width when a frame is no whole number of canvas pixels wide', async () => {
  vi.stubGlobal('devicePixelRatio', 4 / 3);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  container.style.width = '1120px';
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  const context = container.querySelector('canvas')!.getContext('2d')!;

  // The fixture's frames start with a red bar and end with a cyan one. 160 CSS px are 213⅓ canvas pixels: the third frame starts at 427, the seventh at 1280 and runs past the canvas's 1493.
  const color = (x: number) => [...context.getImageData(x, 60, 1, 1).data].map((value) => Math.round(value / 255));
  expect([426, 427, 1279, 1280, 1492].map(color)).toEqual([[0, 1, 1, 1], [1, 0, 0, 1], [0, 1, 1, 1], [1, 0, 0, 1], [0, 1, 1, 1]]);
});

test('follows a change of pixel density', async () => {
  onTestFinished(() => commands.setDeviceScaleFactor(1));
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  const canvas = container.querySelector('canvas')!;
  const heights = new Set<number>();
  const sizes = new ResizeObserver(() => heights.add(canvas.clientHeight));
  sizes.observe(canvas);
  onTestFinished(() => sizes.disconnect());

  for (const ratio of [2, 1]) {
    const loaded = new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));
    await commands.setDeviceScaleFactor(ratio);
    await expect.poll(() => [canvas.width, canvas.height]).toEqual([400 * ratio, 90 * ratio]);
    await loaded;
  }
  // Its height on the page, all along.
  expect(heights).toEqual(new Set([90]));
  // Not at 2: Chromium takes a screenshot at the factor Playwright set, 1, and leaves it there.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
});

test("takes its frames' height at a new pixel density, though the height it kept rounds another way", async () => {
  onTestFinished(() => commands.setDeviceScaleFactor(1));
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  const loaded = new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));

  await commands.setDeviceScaleFactor(1.15);
  await loaded;

  // 90 × 1.15 rounds to 103, and a frame 184 px wide is 104 px tall.
  expect(container.querySelector('canvas')!.height).toBe(104);
});

test('fires error for a stream it cannot read, and reports it when nobody handles it', async () => {
  let reported: unknown;
  const report = (event: ErrorEvent) => {
    reported = event.error;
  };
  window.addEventListener('error', report);
  const strip = createThumbnails({ container, url: missing });
  const fired = await new Promise((resolve) => strip.addEventListener('error', (event) => resolve(event.error)));
  window.removeEventListener('error', report);

  expect(fired).toBeInstanceOf(Error);
  expect(reported).toBe(fired);
});

test('removes what it appended on destroy, and fires no error after it', async () => {
  const failed = (strip: Thumbnails) =>
    new Promise<void>((resolve) =>
      strip.addEventListener('error', (event) => {
        event.preventDefault();
        resolve();
      }),
    );
  const start = performance.now();
  await failed(createThumbnails({ container, url: missing }));
  const failsIn = performance.now() - start;
  container.replaceChildren();

  const strip = createThumbnails({ container, url: missing });
  let fired = false;
  failed(strip).then(() => {
    fired = true;
  });
  strip.destroy();
  expect(container.children).toHaveLength(0);
  await new Promise((resolve) => setTimeout(resolve, 3 * failsIn + 100));

  expect(fired).toBe(false);
});

test("takes a relative url from the page's <base>", async () => {
  const base = document.head.appendChild(document.createElement('base'));
  base.href = '/sine/separate/';
  onTestFinished(() => base.remove());
  const strip = createThumbnails({ container, url: 'master.m3u8' });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
});

test('fires no load after destroy', async () => {
  // No width, no frame to draw: its decode ends without one, and load would follow.
  container.style.width = '0';
  const start = performance.now();
  await new Promise((resolve) => createThumbnails({ container, url }).addEventListener('load', resolve));
  const loadsIn = performance.now() - start;
  container.replaceChildren();

  const strip = createThumbnails({ container, url });
  let fired = false;
  strip.addEventListener('load', () => {
    fired = true;
  });
  strip.destroy();
  await new Promise((resolve) => setTimeout(resolve, 3 * loadsIn + 100));

  expect(fired).toBe(false);
});

test('draws a live stream that ends during its first draw like its recording', async () => {
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  // Its playlist ends 4 s after its first request: segments held 6.5 s end the first draw after that, with a reload due.
  const held = new Promise((resolve) => setTimeout(resolve, 6500));
  const { fetch } = window;
  window.fetch = async (input, init) => {
    if (String(input).includes(`/live/${id}/`) && !String(input).endsWith('.m3u8')) {
      await held;
    }
    return fetch(input, init);
  };
  onTestFinished(() => {
    window.fetch = fetch;
  });
  const strip = createThumbnails({ container, url: `/live/${id}/sine/separate/master.m3u8` });
  await new Promise((resolve) => strip.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
}, 20_000);

test('draws a live stream again each time its playlist lists more', async () => {
  const strip = createThumbnails({ container, url: `/live/g${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8` });
  const canvas = container.querySelector('canvas')!;
  // Its third frame: 1.6 s of the 2 s listed at the open, then 3.2 s of 4 s, then 4.8 s of 6 s.
  const thirds = new Set<string>();
  const sample = () => {
    if (canvas.height > 0) {
      const pixels = canvas.getContext('2d')!.getImageData(320, 0, 80, canvas.height).data;
      if (pixels.some((value) => value > 0)) {
        thirds.add(pixels.join());
      }
    }
  };
  const timer = setInterval(sample, 50);
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  clearInterval(timer);
  sample();

  expect(thirds.size).toBe(3);
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
}, 20_000);

test('stops fetching a live stream once destroyed', async () => {
  const id = `s${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: `/live/${id}/sine/separate/master.m3u8` });
  // Past the first reload: Mediabunny reloads a live playlist once per target duration, 2 s here.
  await new Promise((resolve) => setTimeout(resolve, 2500));
  strip.destroy();
  await new Promise((resolve) => setTimeout(resolve, 4500));

  // Read at the open and at the first reload: one that went on reads it twice more by now.
  expect((await commands.recordedFetches(`/live/${id}`)).filter((path) => path.endsWith('/90p/playlist.m3u8')).length).toBeLessThanOrEqual(2);
}, 20_000);

test('fetches only the segments its frames are in', async () => {
  // Two frames, at 0 and 3 s: in s0 and s1 of three 2 s segments.
  container.style.width = '320px';
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: `${own}/sine/muxed/master.m3u8` });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  // Round-trips Playwright so every request event before load lands before the read.
  await page.screenshot({ save: false });

  expect((await commands.recordedFetches(own)).sort()).toEqual([
    '/sine/muxed/90p/playlist.m3u8',
    '/sine/muxed/90p/s0.ts',
    '/sine/muxed/90p/s1.ts',
    '/sine/muxed/master.m3u8',
  ]);
});

test.each(['separate', 'muxed'])('draws a %s stream it drew before from its playlists alone', async (fixture) => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  const stream = `${own}/sine/${fixture}/master.m3u8`;
  await commands.recordFetches();
  const first = createThumbnails({ container, url: stream });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();

  await new Promise((resolve) => createThumbnails({ container, url: stream }).addEventListener('load', resolve));

  // Round-trips Playwright, so every request event before load has landed by the time it reads.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  const fetched = await commands.recordedFetches(own);
  // What the second draw fetched again: its playlists alone.
  expect(fetched.filter((path, i) => fetched.indexOf(path) < i).sort()).toEqual([`/sine/${fixture}/90p/playlist.m3u8`, `/sine/${fixture}/master.m3u8`]);
});

test('decodes a stream again when its playlists changed', async () => {
  container.style.width = '480px';
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  const muxed = `${own}/sine/muxed/master.m3u8`;
  await commands.recordFetches();
  const first = createThumbnails({ container, url: muxed });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();
  rewrite((text, href) => (href.endsWith(muxed) ? `${text}\n# changed\n` : undefined));

  await new Promise((resolve) => createThumbnails({ container, url: muxed }).addEventListener('load', resolve));

  // Playwright's request events can land after load.
  await expect.poll(async () => (await commands.recordedFetches(own)).filter((path) => path.endsWith('/s0.ts'))).toHaveLength(2);
});

test.each([
  ['width', 640, 1],
  // As many canvas pixels as at 400 px and 1.
  ['pixel density', 200, 2],
])('decodes a stream again at another %s', async (_, width, ratio) => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  const muxed = `${own}/sine/muxed/master.m3u8`;
  await commands.recordFetches();
  const first = createThumbnails({ container, url: muxed });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();
  container.style.width = `${width}px`;
  vi.stubGlobal('devicePixelRatio', ratio);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  await new Promise((resolve) => createThumbnails({ container, url: muxed }).addEventListener('load', resolve));

  await expect.poll(async () => (await commands.recordedFetches(own)).filter((path) => path.endsWith('/s0.ts'))).toHaveLength(2);
});

test('draws its frames again at its new width when its container resizes, even during a draw', async () => {
  container.style.width = '560px';
  // Its segments held past the wait, so the draw at 560 px is still on when the one at 400 px starts.
  const held = new Promise((resolve) => setTimeout(resolve, 600));
  const { fetch } = window;
  window.fetch = async (input, init) => {
    if (!String(input).endsWith('.m3u8')) {
      await held;
    }
    return fetch(input, init);
  };
  onTestFinished(() => {
    window.fetch = fetch;
  });
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: own + url });
  let loads = 0;
  strip.addEventListener('load', () => loads++);

  container.style.width = '400px';
  await new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  expect(loads).toBe(1);
  // Fetched once, by the draw at 400 px: the one at 560 px stops at the resize, before it asks for it.
  expect((await commands.recordedFetches(own)).filter((path) => path.endsWith('/s0.m4s'))).toHaveLength(1);
});

test('reads the stream again when its container resizes after its read failed', async () => {
  let empty = true;
  rewrite((text, href) => (empty && href.endsWith(url) ? '' : undefined));
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('error', (event) => resolve(event.preventDefault()), { once: true }));

  empty = false;
  container.style.width = '300px';
  await new Promise((resolve) => strip.addEventListener('load', resolve));
});

test('draws a live stream that dropped its first segments like its recording at a new width', async () => {
  container.style.width = '560px';
  const strip = createThumbnails({ container, url: `/live/w${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8` });
  await new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));

  // Its playlist lists only its last two segments by now.
  container.style.width = '400px';
  await new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
}, 20_000);

test('keeps its frames while its container is hidden', async () => {
  const strip = createThumbnails({ container, url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  const canvas = container.querySelector('canvas')!;
  const drawn = canvas.toDataURL();
  // Longer than the strip waits after its first frame changed its height.
  await new Promise((resolve) => setTimeout(resolve, 400));

  container.style.width = '300px';
  // The page's own 200 ms timer, started in the frame the width changes in, hides it just before the strip's fires.
  requestAnimationFrame(() => setTimeout(() => (container.style.display = 'none'), 200));
  // Longer than the strip waits for its width to settle.
  await new Promise((resolve) => setTimeout(resolve, 400));

  expect(canvas.toDataURL()).toBe(drawn);
});

test('fetches its playlists once when drawn, and once more for a resize over several frames', async () => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: own + url });
  await new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));
  // Longer than the strip waits for its width to settle.
  await new Promise((resolve) => setTimeout(resolve, 400));

  // Narrower every 50 ms for 500 ms: a strip that drew 200 ms after the first change would draw twice more.
  for (let width = 380; width > 180; width -= 20) {
    container.style.width = `${width}px`;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await new Promise((resolve) => strip.addEventListener('load', resolve, { once: true }));
  // Round-trips Playwright so every request event before load lands before the read.
  await page.screenshot({ save: false });

  expect((await commands.recordedFetches(own)).filter((path) => path === url)).toHaveLength(2);
});

test('fetches nothing once destroyed while its new width settles', async () => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: own + url });
  await new Promise((resolve) => strip.addEventListener('load', resolve));
  // Longer than the strip waits after its first frame changed its height.
  await new Promise((resolve) => setTimeout(resolve, 400));
  container.style.width = '300px';
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  strip.destroy();

  // Longer than the strip waits for its width to settle.
  await new Promise((resolve) => setTimeout(resolve, 400));
  await page.screenshot({ save: false });

  // The draw fetched each once, and nothing came again after destroy.
  const fetched = await commands.recordedFetches(own);
  expect(fetched).toEqual([...new Set(fetched)]);
});

test('draws as if nothing were cached when IndexedDB fails', async () => {
  // A newer version of its database than the strip opens, so each of its requests fails.
  const open = indexedDB.open('scrubline-strips', 2);
  await new Promise((resolve) => (open.onsuccess = resolve));
  open.result.close();

  await new Promise((resolve) => createThumbnails({ container, url }).addEventListener('load', resolve));
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
});
