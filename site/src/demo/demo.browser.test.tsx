import { render } from 'solid-js/web';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Demo } from './demo';
import { presets } from './presets';

const drawn = expect.stringMatching(/^Drawn in \d+\.\d s$/);
const statuses = () => [...document.querySelectorAll('output')].map((output) => output.textContent);

function show() {
  onTestFinished(render(() => <Demo />, document.body));
}

test('draws the playlist in ?src=, then one pasted into the form, and puts it in the link', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  await expect.element(page.getByLabelText('Playlist URL')).toHaveValue('/sine/muxed/master.m3u8');
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
  const [player] = document.getElementsByTagName('video');
  const url = `${location.origin}/sine/separate/master.m3u8`;
  await userEvent.fill(page.getByLabelText('Playlist URL'), url);
  await userEvent.click(page.getByRole('button', { name: 'Draw', exact: true }));
  expect(location.search).toBe(`?src=${url}`);
  expect(player.isConnected).toBe(false);
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
});

test('copies the link with the drawn URL in ?src=, and reads Copied until 2 s after the last copy', async () => {
  vi.useFakeTimers();
  onTestFinished(() => { vi.useRealTimers(); });
  history.replaceState(null, '', '?src=%2Fsine%2Fmuxed%2Fmaster.m3u8');
  show();
  await userEvent.click(page.getByRole('button', { name: 'Copy link' }));
  vi.advanceTimersByTime(1500);
  await userEvent.click(page.getByRole('button', { name: 'Copied' }));
  expect(await navigator.clipboard.readText()).toBe(`${location.origin}/?src=/sine/muxed/master.m3u8`);
  vi.advanceTimersByTime(1000);
  await expect.element(page.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  vi.advanceTimersByTime(1000);
  await expect.element(page.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
});

test('goes from Copy link to the waveform with Tab, as the page shows them', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
  page.getByRole('button', { name: 'Copy link' }).element().focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(document.querySelector('scrubline-waveform'));
});

test('names each preset with its note', async () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  onTestFinished(() => { vi.unstubAllGlobals(); });
  show();
  for (const preset of presets) await expect.element(page.getByRole('button', { name: `${preset.label} ${preset.note}`, exact: true })).toBeInTheDocument();
});

test('seeks the player to the start of the frame clicked on the strip', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
  const [player] = document.getElementsByTagName('video');
  await expect.poll(() => player.duration).toBeGreaterThan(0);
  const strip = document.querySelector('scrubline-thumbnails')!;
  await userEvent.click(strip, { position: { x: 200, y: 10 } });
  expect(player.currentTime).toBeCloseTo((160 / strip.clientWidth) * player.duration, 2);
});

test('says it reads the playlist, then why it stops on a URL that is no playlist', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/peaks.json');
  show();
  expect(page.getByText('Reading the playlist…').element()).toBeInTheDocument();
  await expect.element(page.getByRole('alert')).toHaveTextContent(`${location.origin}/sine/muxed/peaks.json isn't an HLS playlist: it doesn't start with #EXTM3U.`);
  expect(document.querySelector('video')).toBeNull();
});

test('says so when the browser has no WebCodecs, and shows no form, presets or Copy link', async () => {
  const decoder = window.AudioDecoder;
  Reflect.deleteProperty(window, 'AudioDecoder');
  onTestFinished(() => { window.AudioDecoder = decoder; });
  show();
  await expect.element(page.getByText('This browser has no WebCodecs, which scrubline decodes with. Chrome and Edge 99+, Firefox 130+ on desktop and Safari 26+ have it.')).toBeInTheDocument();
  expect(page.getByRole('button').elements()).toEqual([]);
});

test('says to open the page over https or on localhost when it is plain http, and shows no form, presets or Copy link', async () => {
  const decoder = window.AudioDecoder;
  Reflect.deleteProperty(window, 'AudioDecoder');
  onTestFinished(() => { window.AudioDecoder = decoder; });
  vi.spyOn(window, 'isSecureContext', 'get').mockReturnValue(false);
  onTestFinished(() => { vi.restoreAllMocks(); });
  show();
  await expect.element(page.getByText('scrubline decodes with WebCodecs, which browsers turn off on http:// pages other than localhost. Open this page over https:// or on localhost.')).toBeInTheDocument();
  expect(page.getByText('This browser has no WebCodecs, which scrubline decodes with. Chrome and Edge 99+, Firefox 130+ on desktop and Safari 26+ have it.').elements()).toEqual([]);
  expect(page.getByRole('button').elements()).toEqual([]);
});

test('draws the URL already drawn again when Draw is pressed', async () => {
  const url = `${location.origin}/sine/muxed/master.m3u8`;
  history.replaceState(null, '', `?src=${url}`);
  show();
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
  const [player] = document.getElementsByTagName('video');
  await userEvent.click(page.getByRole('button', { name: 'Draw', exact: true }));
  await expect.poll(() => player.isConnected).toBe(false);
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
});

test('puts the first preset in the form when ?src= is empty', async () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  onTestFinished(() => { vi.unstubAllGlobals(); });
  history.replaceState(null, '', '?src=');
  show();
  await expect.element(page.getByLabelText('Playlist URL')).toHaveValue(presets[0].url);
});

test('decodes the waveform in a worker, so the page fetches no audio segment', async () => {
  performance.clearResourceTimings();
  await new Promise((resolve) => { const request = indexedDB.deleteDatabase('scrubline'); request.onsuccess = request.onerror = resolve; });
  history.replaceState(null, '', '?src=/sine/separate/master.m3u8');
  show();
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
  const fetched = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  // hls.js fetches its segments with XHR, so a fetch() for one is the page decoding.
  expect(fetched.filter((entry) => entry.initiatorType === 'fetch' && entry.name.includes('/sine/separate/audio/s'))).toEqual([]);
});

test('says a live stream is drawn again as it grows, then how long it took once its playlist ends', async () => {
  history.replaceState(null, '', `?src=/live/g${Math.random().toString(36).slice(2, 8)}/sine/muxed/master.m3u8`);
  show();
  const live = 'Live: drawn again as the playlist grows';
  // The fixture lists its last segment, and ends, about 4 s after the first request.
  await expect.poll(statuses, { timeout: 3000 }).toEqual([live, live]);
  await expect.poll(statuses, { timeout: 20000 }).toEqual([drawn, drawn]);
}, 20000);

test('says Drawing… under a strip still drawing a recording, not Live', async () => {
  const real = fetch;
  let calls = 0;
  // The check's fetch goes through; the strip's hang, so it is still drawing once the player knows the stream.
  vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => (calls++ === 0 ? real(...args) : new Promise(() => {})));
  onTestFinished(() => { vi.unstubAllGlobals(); });
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  await expect.poll(() => document.querySelector('video')?.duration).toBeGreaterThan(0);
  expect(statuses()[1]).toBe('Drawing…');
});
