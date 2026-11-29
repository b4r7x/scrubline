import { expect, test, vi } from 'vitest';
import { check } from './check';

test('a fetch that fails', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  expect(await check('https://a.b/master.m3u8')).toBe("Couldn't fetch https://a.b/master.m3u8. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.");
});
