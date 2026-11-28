import { expect, test } from 'vitest';
import { verdict } from './playlist';

const media = '#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:2,\nseg0.ts\n';

test('a media playlist that ends is a recording', () => {
  expect(verdict('https://a.b/v/index.m3u8', 200, `${media}#EXT-X-ENDLIST\n`)).toEqual({});
});

test('a media playlist that does not end is live', () => {
  expect(verdict('https://a.b/v/index.m3u8', 200, media).problem).toMatch(/^This is a live stream/);
});

test('a master gives its first variant against its own URL', () => {
  const master = '#EXTM3U\r\n#EXT-X-STREAM-INF:BANDWIDTH=1\r\n../low/index.m3u8\r\n#EXT-X-STREAM-INF:BANDWIDTH=2\r\nhigh.m3u8\r\n';
  expect(verdict('https://a.b/hls/master.m3u8', 200, master)).toEqual({ next: 'https://a.b/low/index.m3u8' });
});

test('a page that is no playlist', () => {
  expect(verdict('https://a.b/', 200, '<!doctype html>').problem).toBe("https://a.b/ isn't an HLS playlist: it doesn't start with #EXTM3U.");
});

test('an HTTP error', () => {
  expect(verdict('https://a.b/x.m3u8', 404, '')).toEqual({ problem: 'The server answered 404 for https://a.b/x.m3u8.' });
});
