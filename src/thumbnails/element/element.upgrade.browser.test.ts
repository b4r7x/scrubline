import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

const url = '/sine/separate/master.m3u8';

// Its own file, so nothing has defined the element yet.
test('follows a src set before it is defined', async () => {
  document.body.innerHTML = '<div style="width: 400px"></div>';
  const strip = document.createElement('scrubline-thumbnails');
  strip.src = url;
  document.querySelector('div')!.append(strip);
  await import('./element.ts');
  await new Promise((resolve) => strip.addEventListener('load', resolve));

  expect(strip.getAttribute('src')).toBe(url);
  await expect.element(page.elementLocator(strip)).toMatchScreenshot('thumbnails');

  strip.src = '';
  expect(strip.clientHeight).toBe(0);
});
