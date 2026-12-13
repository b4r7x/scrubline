import { beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { audioInfo } from '../../core/audio/decode.ts';
import { rewrite } from '../../core/hls/rewrite.fixture.ts';
import { createWaveform } from './create.ts';
import type { Gradient, Waveform } from '../types.ts';
import { styled } from './styled.fixture.ts';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';
const worker = () => new Worker(new URL('../load/worker.ts', import.meta.url), { type: 'module' });
const ways = [['on the page', undefined], ['in a worker', worker]] as const;
const failed = (waveform: Waveform) =>
  new Promise<void>((resolve) =>
    waveform.addEventListener('error', (event) => {
      event.preventDefault();
      resolve();
    }),
  );

let container: HTMLElement;
let media: HTMLVideoElement;

beforeEach(async () => {
  // Nothing cached from an earlier test.
  await new Promise((resolve) => (indexedDB.deleteDatabase('scrubline').onsuccess = resolve));
  document.body.innerHTML = '<video></video><div style="width: 640px"></div>';
  media = document.querySelector('video')!;
  media.currentTime = 3;
  container = document.querySelector('div')!;
});

test.each(ways)('draws the sine with the playhead at the media time, decoding %s', async (_, worker) => {
  const waveform = createWaveform({ container, media, url, worker });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('sine');
});

test("draws at the screen's pixel density", async () => {
  vi.stubGlobal('devicePixelRatio', 2);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const waveform = createWaveform({ container, media, url, appearance: styled });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  for (const canvas of container.querySelectorAll('canvas')) {
    expect([canvas.width, canvas.height]).toEqual([2 * canvas.clientWidth, 2 * canvas.clientHeight]);
  }
  // This screen has a pixel per CSS pixel, so it shows the drawing scaled back down: the same picture, but for one pixel of rounding. At the default color threshold, 0.1, a vertical gradient that stops halfway down the bars would pass.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled', { comparatorOptions: { threshold: 0.05, allowedMismatchedPixels: 1 } });
});

test('has a canvas pixel per screen pixel in a container a fraction of a pixel wide', async () => {
  vi.stubGlobal('devicePixelRatio', 2);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  container.style.width = '640.5px';
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  expect([...container.querySelectorAll('canvas')].map((canvas) => canvas.width)).toEqual([1281, 1281]);
});

test('has a canvas pixel per screen pixel once a transform it was made under ends', async () => {
  // Like a dialog that scales in as it opens: nothing resizes the waveform when the transform ends.
  container.style.transform = 'scale(0.5)';
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  container.style.transform = '';

  expect([...container.querySelectorAll('canvas')].map((canvas) => canvas.width)).toEqual([640, 640]);
});

test('follows a change of pixel density', async () => {
  onTestFinished(() => commands.setDeviceScaleFactor(1));
  const waveform = createWaveform({ container, media, url, appearance: styled });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  const canvases = [...container.querySelectorAll('canvas')];

  for (const ratio of [2, 1]) {
    await commands.setDeviceScaleFactor(ratio);
    await expect.poll(() => canvases.map((canvas) => [canvas.width / canvas.clientWidth, canvas.height / canvas.clientHeight])).toEqual([[ratio, ratio], [ratio, ratio]]);
  }
  // Not at 2: Chromium takes a screenshot at the factor Playwright set, 1, and leaves it there.
  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
});

test('has the whole waveform drawn when load fires', async () => {
  const waveform = createWaveform({ container, media, url });
  const canvas = container.querySelector('canvas')!;
  const atLoad = await new Promise((resolve) => waveform.addEventListener('load', () => resolve(canvas.toDataURL())));
  await new Promise(requestAnimationFrame);

  expect(canvas.toDataURL()).toBe(atLoad);
});

test.each(ways)('draws a stream it has drawn before from its playlists alone, decoded first %s', async (_, worker) => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const first = createWaveform({ container, media, url: own + url, worker });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  const drawn = container.querySelector('canvas')!.toDataURL();
  first.destroy();

  const again = createWaveform({ container, media, url: own + url });
  await new Promise((resolve) => again.addEventListener('load', resolve));

  expect(container.querySelector('canvas')!.toDataURL()).toBe(drawn);
  // Playwright's request events can land after load: poll for the second draw's first, then a screenshot round-trips Playwright for the rest.
  await expect.poll(async () => (await commands.recordedFetches(own)).filter((path) => path === url)).toHaveLength(2);
  await page.screenshot({ save: false });
  const segments = (await commands.recordedFetches(own)).filter((path) => !path.endsWith('.m3u8'));
  expect(segments).toEqual([...new Set(segments)]);
});

test('decodes a stream again when its playlists changed', async () => {
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const first = createWaveform({ container, media, url: own + url });
  await new Promise((resolve) => first.addEventListener('load', resolve));
  first.destroy();
  rewrite((text, href) => (href.endsWith(url) ? `${text}\n# changed\n` : undefined));

  const again = createWaveform({ container, media, url: own + url });
  await new Promise((resolve) => again.addEventListener('load', resolve));

  await expect.poll(async () => (await commands.recordedFetches(own)).filter((path) => path.endsWith('/audio/s1.m4s'))).toHaveLength(2);
});

test('draws as if nothing were cached when IndexedDB fails', async () => {
  // A newer version of its database than the waveform opens, so each of its requests fails.
  const open = indexedDB.open('scrubline', 2);
  await new Promise((resolve) => (open.onsuccess = resolve));
  open.result.close();

  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('sine');
});

test.each(ways)('stops fetching a live stream once destroyed, decoding %s', async (_, worker) => {
  const id = `s${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const waveform = createWaveform({ container, media, url: `/live/${id}/sine/separate/master.m3u8`, worker });
  // Past the first reload: Mediabunny reloads a live playlist once per target duration, 2 s here.
  await new Promise((resolve) => setTimeout(resolve, 2500));
  waveform.destroy();
  await new Promise((resolve) => setTimeout(resolve, 4500));

  // Read at the open and at the first reload: one that went on reads it twice more by now.
  expect((await commands.recordedFetches(`/live/${id}`)).filter((path) => path.endsWith('/audio/playlist.m3u8')).length).toBeLessThanOrEqual(2);
}, 20_000);

test.each(ways)('draws a live stream as its playlist grows, and like its recording once it ends, decoding %s', async (_, worker) => {
  const waveform = createWaveform({ container, media, url: `/live/g${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`, worker });
  let loaded = false;
  waveform.addEventListener('load', () => (loaded = true));
  const playhead = container.querySelector<HTMLElement>('[part=playhead]')!;
  // Past the canvas while the duration is the 2.005 s the open listed, and at 0 before the first frame.
  await expect.poll(() => playhead.getBoundingClientRect().x - container.getBoundingClientRect().x, { timeout: 15_000 }).toSatisfy((x: number) => x > 0 && x < 640);
  expect(loaded).toBe(false);
  // The frame that moved the playhead wrote ARIA too, with the 4 or 6 s listed by then.
  const slider = page.getByRole('slider', { name: 'Seek' });
  expect(slider.element().getAttribute('aria-valuetext')).toMatch(/^0:03 of 0:0[46]$/);
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('sine');
  await expect.element(slider).toHaveAttribute('aria-valuetext', '0:03 of 0:06');
  await expect.element(slider).toHaveAttribute('aria-valuenow', '3');
}, 20_000);

test('keeps decoding in a worker while the page is busy', async () => {
  const id = Math.random().toString(36).slice(2, 8);
  await commands.recordFetches();
  const waveform = createWaveform({ container, media, url: `/held/${id}/sine/muxed/master.m3u8`, worker });
  // The worker has booted and started once it asks for the playlist, which the server holds until the page's thread is stuck.
  await expect.poll(() => commands.recordedFetches(`/held/${id}`), { timeout: 10_000 }).toContain('/sine/muxed/master.m3u8');
  // Synchronous: the page's thread runs nothing until the server answers.
  const busy = new XMLHttpRequest();
  busy.open('GET', `/held/${id}/release`, false);
  busy.send();

  expect(busy.responseText).toMatch(/\.ts$/);
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
}, 20_000);

test("takes a relative url from the page's <base>, decoding in a worker", async () => {
  const base = document.head.appendChild(document.createElement('base'));
  base.href = '/sine/separate/';
  onTestFinished(() => base.remove());
  const waveform = createWaveform({ container, media, url: 'master.m3u8', worker });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
});

test("fires error when its worker doesn't start", async () => {
  await failed(createWaveform({ container, media, url, worker: () => new Worker('/missing/worker.js', { type: 'module' }) }));
});

test('replaces its appearance, changes part of it, and follows the CSS variables of its container where the page stops transitions', async () => {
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
  const reduced = document.createElement('style');
  reduced.textContent = '* { transition: none !important }';
  document.head.append(reduced);
  onTestFinished(() => reduced.remove());
  container.style.setProperty('--scrubline-color', 'green');

  await expect.element(drawn).toMatchScreenshot('restyled');
});

test('draws in a container put on the page after it was made', async () => {
  container.remove();
  const waveform = createWaveform({ container, media, url, appearance: styled });
  document.body.append(container);
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
});

test('draws again at its new width when its container resizes, and fetches nothing for it', async () => {
  container.style.width = '960px';
  const own = `/own/${Math.random().toString(36).slice(2, 8)}`;
  await commands.recordFetches();
  const waveform = createWaveform({ container, media, url: own + url, appearance: styled });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  container.style.width = '640px';

  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
  // The draw fetched each once, and the resize none again.
  const fetched = await commands.recordedFetches(own);
  expect(fetched).toEqual([...new Set(fetched)]);
});

test('raises no error on the page when its container resizes', async () => {
  const messages: string[] = [];
  const listener = (event: ErrorEvent) => messages.push(event.message);
  window.addEventListener('error', listener);
  onTestFinished(() => window.removeEventListener('error', listener));
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  container.style.width = '320px';
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  expect(messages).toEqual([]);
});

test('leaves the object it was given alone when a function changes its appearance', () => {
  const gradient: Gradient = { direction: 'vertical', stops: [[0, 'red'], [1, 'blue']] };
  const waveform = createWaveform({ container, media, url, appearance: { bar: { color: gradient } } });

  waveform.setAppearance((appearance) => {
    (appearance.bar.color as Gradient).stops.push([0.5, 'green']);
  });

  expect(gradient.stops).toHaveLength(2);
  waveform.destroy();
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
  expect(container.querySelector('[part~=slider], [tabindex]')).toBeNull();
  expect(getComputedStyle(container.firstElementChild!).touchAction).toBe('auto');
  expect(media.currentTime).toBe(3);

  waveform.readOnly = false;
  const slider = page.getByRole('slider', { name: 'Seek' });
  await expect.element(slider).toHaveAttribute('part', 'slider');
  await expect.element(slider).toHaveAttribute('aria-valuetext', '0:03 of 0:06');
  await slider.click({ position: { x: 160, y: 50 } });
  expect(media.currentTime).toBeCloseTo(duration / 4);
});

test('stops seeking when readOnly is set in the middle of a drag', async () => {
  const { duration } = await audioInfo(url);
  const waveform = createWaveform({ container, media, url });
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  waveform.addEventListener('seek', () => (waveform.readOnly = true), { once: true });

  await userEvent.dragAndDrop(page.getByRole('slider', { name: 'Seek' }), page.elementLocator(document.body), {
    sourcePosition: { x: 320, y: 50 },
    targetPosition: { x: 900, y: 50 },
  });

  expect(media.currentTime).toBeCloseTo(duration / 2);
});

test('stops its playhead and takes no press once a segment fails', async () => {
  rewrite((text, href) => (href.endsWith('/audio/playlist.m3u8') ? text.replace('s2.m4s', 'gone.m4s') : undefined));
  await failed(createWaveform({ container, media, url }));
  const playhead = container.querySelector<HTMLElement>('[part=playhead]')!;
  const x = playhead.getBoundingClientRect().x;

  media.currentTime = 6;
  await page.getByRole('slider', { name: 'Seek' }).click({ position: { x: 160, y: 50 } });

  expect(media.currentTime).toBe(6);
  expect(playhead.getBoundingClientRect().x).toBe(x);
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
  const start = performance.now();
  await failed(createWaveform({ container, media, url: missing }));
  const failsIn = performance.now() - start;
  container.replaceChildren();

  const waveform = createWaveform({ container, media, url: missing });
  let fired = false;
  failed(waveform).then(() => {
    fired = true;
  });
  waveform.destroy();
  await new Promise((resolve) => setTimeout(resolve, 3 * failsIn + 100));

  expect(fired).toBe(false);
  expect(container.children).toHaveLength(0);
});

test('throws on a URL it cannot parse, and appends nothing', () => {
  expect(() => createWaveform({ container, media, url: 'http://' })).toThrow(TypeError);
  expect(container.children).toHaveLength(0);
});
