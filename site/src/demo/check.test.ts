import { expect, test, vi } from 'vitest';
import { check } from './check';

test('a master whose first variant is live', async () => {
  const files: Record<string, string> = {
    'https://a.b/master.m3u8': '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nlow.m3u8\n',
    'https://a.b/low.m3u8': '#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:2,\nseg0.ts\n',
  };
  vi.stubGlobal('fetch', async (url: string) => ({ url, status: 200, text: async () => files[url] }));
  expect(await check('https://a.b/master.m3u8')).toMatch(/^This is a live stream/);
});

test('a fetch that fails', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  expect(await check('https://a.b/master.m3u8')).toBe("Couldn't fetch https://a.b/master.m3u8. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.");
});
