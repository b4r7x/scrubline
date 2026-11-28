import { expect, test } from 'vitest';
import { link } from './permalink';

test('keeps / and : readable', () => {
  expect(link('https://a.b/c/master.m3u8')).toBe('?src=https://a.b/c/master.m3u8');
});

test('gives back a URL with a query of its own', () => {
  const url = 'https://a.b/m.m3u8?token=a+b&x=%2F#t';
  expect(new URLSearchParams(link(url)).get('src')).toBe(url);
});
