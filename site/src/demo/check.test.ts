import { expect, test, vi } from 'vitest';
import { check } from './check';

const failed = "Couldn't fetch https://a.b/master.m3u8. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.";

test('a fetch that fails', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  expect(await check('https://a.b/master.m3u8')).toBe(failed);
});

test('a body that breaks off', async () => {
  const body = new ReadableStream({ start: (controller) => controller.error(new TypeError('network error')) });
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body)));
  expect(await check('https://a.b/master.m3u8')).toBe(failed);
});

test('a body that never ends gets its verdict from its start', async () => {
  const body = new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode('ID3')) });
  vi.stubGlobal('fetch', () => Promise.resolve(Object.defineProperty(new Response(body), 'url', { value: 'https://a.b/radio.mp3' })));
  expect(await check('https://a.b/radio.mp3')).toBe("https://a.b/radio.mp3 isn't an HLS playlist: it doesn't start with #EXTM3U.");
});

test('a body that never ends stops downloading once checked', async () => {
  let downloading = true;
  const body = new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode('ID3')), cancel: () => { downloading = false; } });
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body)));
  await check('https://a.b/radio.mp3');
  expect(downloading).toBe(false);
});
