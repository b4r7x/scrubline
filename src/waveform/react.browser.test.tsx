import { createRoot } from 'react-dom/client';
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { Waveform } from './react';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';

let container: HTMLElement;
let media: HTMLVideoElement;

beforeEach(() => {
  document.body.innerHTML = '<video></video><div style="width: 640px"></div>';
  media = document.querySelector('video')!;
  media.currentTime = 3;
  container = document.querySelector('div')!;
});

test('draws the sine with the playhead at the media time', async () => {
  await new Promise<void>((resolve) => createRoot(container).render(<Waveform url={url} media={media} onLoad={resolve} />));

  await expect.element(page.elementLocator(container.querySelector('canvas')!)).toMatchScreenshot('sine');
});

test('passes an error to onError instead of reporting it', async () => {
  let reported = false;
  const report = () => {
    reported = true;
  };
  window.addEventListener('error', report);
  const error = await new Promise((resolve) =>
    createRoot(container).render(<Waveform url={missing} media={media} onError={resolve} />),
  );
  window.removeEventListener('error', report);

  expect(error).toBeInstanceOf(Error);
  expect(reported).toBe(false);
});
