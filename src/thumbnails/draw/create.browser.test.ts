import { beforeEach, expect, onTestFinished, test } from 'vitest';
import { commands, page } from 'vitest/browser';
import { createThumbnails } from './create';
import type { Thumbnails } from '../types';

declare module 'vitest/browser' {
  interface BrowserCommands {
    recordFetches: () => Promise<void>;
    recordedFetches: () => Promise<string[]>;
  }
}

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

test('fetches only the segments its frames are in', async () => {
  // Two frames, at 0 and 3 s: in s0 and s1 of three 2 s segments.
  container.style.width = '320px';
  await commands.recordFetches();
  const strip = createThumbnails({ container, url: '/sine/muxed/master.m3u8' });
  await new Promise((resolve) => strip.addEventListener('load', resolve));

  const fetched = (await commands.recordedFetches()).filter((path) => path.startsWith('/sine/muxed/'));
  expect(fetched.sort()).toEqual([
    '/sine/muxed/90p/playlist.m3u8',
    '/sine/muxed/90p/s0.ts',
    '/sine/muxed/90p/s1.ts',
    '/sine/muxed/master.m3u8',
  ]);
});

test.each(['separate', 'muxed'])('draws a %s stream it drew before from its playlists alone', async (fixture) => {
  const stream = `/sine/${fixture}/master.m3u8`;
  const first = createThumbnails({ container, url: stream });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  // Round-trips Playwright so the first draw's last request event lands before recordFetches clears it.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  first.destroy();

  await commands.recordFetches();
  await new Promise((resolve) => createThumbnails({ container, url: stream }).addEventListener('load', resolve));

  // Same before recordedFetches: every request event before load has landed by the time it reads.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  const fetched = (await commands.recordedFetches()).filter((path) => path.startsWith(`/sine/${fixture}/`));
  expect(fetched.sort()).toEqual([`/sine/${fixture}/90p/playlist.m3u8`, `/sine/${fixture}/master.m3u8`]);
});

test('decodes a stream again when its playlists changed', async () => {
  container.style.width = '480px';
  const muxed = '/sine/muxed/master.m3u8';
  const first = createThumbnails({ container, url: muxed });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();
  const realFetch = window.fetch;
  onTestFinished(() => {
    window.fetch = realFetch;
  });
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    if (!response.url.endsWith(muxed)) {
      return response;
    }
    const changed = new Response(`${await response.text()}\n# changed\n`);
    // prefetch.ts resolves the playlist's URIs against it, and a new Response has none.
    return Object.defineProperty(changed, 'url', { value: response.url });
  };

  await commands.recordFetches();
  await new Promise((resolve) => createThumbnails({ container, url: muxed }).addEventListener('load', resolve));

  expect((await commands.recordedFetches()).some((path) => path.endsWith('.ts'))).toBe(true);
});

test('decodes a stream again at another width', async () => {
  const muxed = '/sine/muxed/master.m3u8';
  const first = createThumbnails({ container, url: muxed });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();
  container.style.width = '640px';

  await commands.recordFetches();
  await new Promise((resolve) => createThumbnails({ container, url: muxed }).addEventListener('load', resolve));

  expect((await commands.recordedFetches()).some((path) => path.endsWith('.ts'))).toBe(true);
});

test('draws as if nothing were cached when IndexedDB fails', async () => {
  // A newer version of its database than the strip opens, so each of its requests fails.
  const open = indexedDB.open('scrubline-strips', 2);
  await new Promise((resolve) => (open.onsuccess = resolve));
  open.result.close();

  await new Promise((resolve) => createThumbnails({ container, url }).addEventListener('load', resolve));
  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
});
