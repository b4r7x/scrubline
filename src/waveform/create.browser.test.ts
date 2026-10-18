import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createWaveform } from './create';
import { styled } from './styled.fixture';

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
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container.querySelector('canvas')!)).toMatchScreenshot('sine');
});

test('replaces its appearance, changes part of it, and follows the CSS variables of its container', async () => {
  const waveform = createWaveform({ container, media, url, appearance: { gain: 0.1 } });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  const canvas = page.elementLocator(container.querySelector('canvas')!);

  waveform.setAppearance(styled);

  await expect.element(canvas).toMatchScreenshot('styled');

  waveform.setAppearance((appearance) => {
    appearance.align = 'top';
    appearance.gain /= 2;
    appearance.bar.width = 2;
    appearance.color = 'var(--scrubline-color)';
  });
  container.style.setProperty('--scrubline-color', 'green');

  await expect.element(canvas).toMatchScreenshot('restyled');
});

test('fires error for a stream it cannot read, and reports it when nobody handles it', async () => {
  let reported: unknown;
  const report = (event: ErrorEvent) => {
    reported = event.error;
  };
  window.addEventListener('error', report);
  const waveform = createWaveform({ container, media, url: missing });
  const fired = await new Promise((resolve) => waveform.addEventListener('error', (event) => resolve(event.error)));
  window.removeEventListener('error', report);

  expect(fired).toBeInstanceOf(Error);
  expect(reported).toBe(fired);
});

test('removes its canvas on destroy, and fires no error after it', async () => {
  const waveform = createWaveform({ container, media, url: missing });
  let fired = false;
  waveform.addEventListener('error', () => {
    fired = true;
  });
  const answered = new Promise<void>((resolve) =>
    new PerformanceObserver((list, observer) => {
      if (list.getEntriesByName(new URL(missing, location.href).href).length > 0) {
        observer.disconnect();
        resolve();
      }
    }).observe({ type: 'resource' }),
  );
  waveform.destroy();
  // Made once the destroyed one has its 404, so the error that one would fire comes first.
  await answered;
  const next = createWaveform({ container, media, url: missing });
  await new Promise<void>((resolve) =>
    next.addEventListener('error', (event) => {
      event.preventDefault();
      resolve();
    }),
  );

  expect(fired).toBe(false);
  expect(container.querySelectorAll('canvas')).toHaveLength(1);
});
