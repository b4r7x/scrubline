import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { audioInfo } from '../core/audio/decode';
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

  await expect.element(page.elementLocator(container)).toMatchScreenshot('sine');
});

test('has the whole waveform drawn when load fires', async () => {
  const waveform = createWaveform({ container, media, url });
  const canvas = container.querySelector('canvas')!;
  const atLoad = await new Promise((resolve) => waveform.addEventListener('load', () => resolve(canvas.toDataURL())));
  await new Promise(requestAnimationFrame);

  expect(canvas.toDataURL()).toBe(atLoad);
});

test('fetches each playlist once', async () => {
  const start = performance.now();
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  const playlists = performance
    .getEntriesByType('resource')
    .filter((entry) => entry.startTime >= start && entry.name.endsWith('.m3u8'))
    .map((entry) => entry.name);
  expect(playlists.length).toBeGreaterThan(0);
  expect(playlists).toEqual([...new Set(playlists)]);
});

test('replaces its appearance, changes part of it, and follows the CSS variables of its container', async () => {
  const waveform = createWaveform({ container, media, url, appearance: { gain: 0.1 } });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  const drawn = page.elementLocator(container);

  waveform.setAppearance(styled);

  await expect.element(drawn).toMatchScreenshot('styled');

  waveform.setAppearance((appearance) => {
    appearance.align = 'top';
    appearance.gain /= 2;
    appearance.bar.width = 2;
    appearance.bar.color = 'var(--scrubline-color)';
  });
  container.style.setProperty('--scrubline-color', 'green');

  await expect.element(drawn).toMatchScreenshot('restyled');
});

test('seeks the media where it is pressed and dragged to', async () => {
  const { duration } = await audioInfo(url);
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  const slider = page.getByRole('slider', { name: 'Seek' });

  await slider.click({ position: { x: 160, y: 50 } });
  expect(media.currentTime).toBeCloseTo(duration / 4);

  await userEvent.dragAndDrop(slider, page.elementLocator(document.body), {
    sourcePosition: { x: 320, y: 50 },
    targetPosition: { x: 900, y: 50 },
  });
  expect(media.currentTime).toBe(duration);
});

test('seeks with the arrow keys, Home and End, and tells where it is', async () => {
  const { duration } = await audioInfo(url);
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  const slider = page.getByRole('slider', { name: 'Seek' });
  await expect.element(slider).toHaveAttribute('aria-valuetext', '0:03 of 0:06');

  slider.element().focus();
  await userEvent.keyboard('{ArrowLeft}');
  expect(media.currentTime).toBe(0);
  await userEvent.keyboard('{ArrowRight}');
  expect(media.currentTime).toBe(5);
  await userEvent.keyboard('{End}');
  expect(media.currentTime).toBe(duration);
  await expect.element(slider).toHaveAttribute('aria-valuetext', '0:06 of 0:06');
  await userEvent.keyboard('{Home}');
  expect(media.currentTime).toBe(0);
});

test('lets a listener take the seek over', async () => {
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  let time: number | undefined;
  waveform.addEventListener('seek', (event) => {
    event.preventDefault();
    time = event.time;
  });

  page.getByRole('slider', { name: 'Seek' }).element().focus();
  await userEvent.keyboard('{Home}');

  expect(time).toBe(0);
  expect(media.currentTime).toBe(3);
});

test('is no slider and takes no press while readOnly', async () => {
  const { duration } = await audioInfo(url);
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  waveform.readOnly = true;
  await page.elementLocator(container).click({ position: { x: 160, y: 50 } });
  expect(page.getByRole('slider').query()).toBeNull();
  expect(media.currentTime).toBe(3);

  waveform.readOnly = false;
  const slider = page.getByRole('slider', { name: 'Seek' });
  await expect.element(slider).toHaveAttribute('aria-valuetext', '0:03 of 0:06');
  await slider.click({ position: { x: 160, y: 50 } });
  expect(media.currentTime).toBeCloseTo(duration / 4);
});

test('takes no press on a stream it cannot read', async () => {
  const waveform = createWaveform({ container, media, url: missing });
  await new Promise<void>((resolve) =>
    waveform.addEventListener('error', (event) => {
      event.preventDefault();
      resolve();
    }),
  );

  await page.getByRole('slider', { name: 'Seek' }).click({ position: { x: 160, y: 50 } });

  expect(media.currentTime).toBe(3);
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

test('removes what it appended on destroy, and fires no error after it', async () => {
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
  expect(container.children).toHaveLength(1);
});
