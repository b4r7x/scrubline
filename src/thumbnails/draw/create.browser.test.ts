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

beforeEach(() => {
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
