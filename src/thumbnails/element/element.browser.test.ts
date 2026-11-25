import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import './element';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';

let container: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = '<div style="width: 400px"></div>';
  container = document.querySelector('div')!;
});

test('draws the strip of its src', async () => {
  const strip = document.createElement('scrubline-thumbnails');
  strip.src = url;
  const loaded = new Promise((resolve) => strip.addEventListener('load', resolve));
  container.append(strip);
  await loaded;

  await expect.element(page.elementLocator(strip)).toMatchScreenshot('thumbnails');
});

test('draws again when its src changes, and removes its strips when it is removed', async () => {
  const strip = document.createElement('scrubline-thumbnails');
  strip.src = missing;
  const failed = new Promise<void>((resolve) =>
    strip.addEventListener('error', (event) => {
      event.preventDefault();
      resolve();
    }),
  );
  container.append(strip);
  await failed;

  strip.src = url;
  await new Promise((resolve) => strip.addEventListener('load', resolve));

  await expect.element(page.elementLocator(strip)).toMatchScreenshot('thumbnails');

  strip.remove();
  expect(strip.shadowRoot!.querySelector('canvas')).toBeNull();
});

test('fires error for a stream it cannot read, and reports it when nobody handles it', async () => {
  const strip = document.createElement('scrubline-thumbnails');
  strip.src = missing;
  const reported: Error[] = [];
  const report = (event: ErrorEvent) => reported.push(event.error);
  window.addEventListener('error', report);
  const fired = new Promise((resolve) => strip.addEventListener('error', (event) => resolve(event.error)));
  container.append(strip);
  const error = await fired;
  window.removeEventListener('error', report);

  expect(error).toBeInstanceOf(Error);
  expect(reported).toHaveLength(1);
  expect(reported[0]).toBe(error);
});
