import { createRoot } from 'react-dom/client';
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { Thumbnails } from './react';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';
// fetch() turns down a URL with a user name and password before any request, so its error comes at once.
const refused = 'http://user:pass@localhost/master.m3u8';

let container: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = '<div style="width: 400px"></div>';
  container = document.querySelector('div')!;
});

test('draws the strip of its url', async () => {
  await new Promise<void>((resolve) => createRoot(container).render(<Thumbnails url={url} onLoad={resolve} />));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
});

test('draws again in place of the old strip when its url changes, and removes it on unmount', async () => {
  const root = createRoot(container);
  // The same callbacks on every render, so only the url changes.
  let settle: (outcome: unknown) => void;
  const onLoad = () => settle('load');
  const onError = (error: Error) => settle(error);
  const show = (next: string) =>
    new Promise((resolve) => {
      settle = resolve;
      root.render(<Thumbnails url={next} onLoad={onLoad} onError={onError} />);
    });
  await show(url);
  await show('/sine/muxed/master.m3u8');

  await expect.element(page.elementLocator(container)).toMatchScreenshot('thumbnails');
  expect(await show(missing)).toBeInstanceOf(Error);

  const strip = container.firstElementChild!;
  root.unmount();
  expect(strip.querySelector('canvas')).toBeNull();
});

test('passes an error to onError instead of reporting it', async () => {
  let reported = false;
  const report = () => {
    reported = true;
  };
  window.addEventListener('error', report);
  const error = await new Promise((resolve) =>
    createRoot(container).render(<Thumbnails url={refused} onError={resolve} />),
  );
  window.removeEventListener('error', report);

  expect(error).toBeInstanceOf(Error);
  expect(reported).toBe(false);
});
