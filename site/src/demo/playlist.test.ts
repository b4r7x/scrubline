import { expect, test } from 'vitest';
import { verdict } from './playlist';

test('a playlist gives no problem', () => {
  expect(verdict('https://a.b/v/index.m3u8', 200, '#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:2,\nseg0.ts\n')).toBeUndefined();
});

test('a page that is no playlist', () => {
  expect(verdict('https://a.b/', 200, '<!doctype html>')).toBe("https://a.b/ isn't an HLS playlist: it doesn't start with #EXTM3U.");
});

test('an HTTP error', () => {
  expect(verdict('https://a.b/x.m3u8', 404, '')).toBe('The server answered 404 for https://a.b/x.m3u8.');
});
