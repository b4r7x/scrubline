import { expect, test } from 'vitest';
import { kind } from './kind';

test('tells a playlist by its .m3u8', () => {
  expect(kind('http://localhost:5173/sine/separate/master.m3u8')).toBe('playlists');
  expect(kind('https://storage.googleapis.com/shaka-demo-assets/bbb-dark-truths-hls/playlist_a-eng-0128k-aac-2c.mp4.m3u8')).toBe('playlists');
  expect(kind('https://example.com/a/b.m3u8?token=1')).toBe('playlists');
});

test('tells an init segment by its name', () => {
  expect(kind('http://localhost:5173/sine/separate/audio/init_0.mp4')).toBe('init');
  expect(kind('https://storage.googleapis.com/shaka-demo-assets/bbb-dark-truths-hls/a-eng-0128k-aac-2c-init.mp4')).toBe('init');
});

test('counts everything else as a segment', () => {
  expect(kind('http://localhost:5173/sine/separate/audio/s0.m4s')).toBe('segments');
  expect(kind('http://localhost:5173/sine/muxed/90p/s0.ts')).toBe('segments');
  expect(kind('https://storage.googleapis.com/shaka-demo-assets/bbb-dark-truths-hls/a-eng-0128k-aac-2c-s1.mp4')).toBe('segments');
});
