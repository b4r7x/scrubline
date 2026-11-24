import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import './element';
import { styled } from '../draw/styled.fixture';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';

let container: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = '<video id="player"></video><div style="width: 640px"></div>';
  document.querySelector('video')!.currentTime = 3;
  container = document.querySelector('div')!;
});

test('draws the sine with the playhead of the <video> it is for, found next to it in a shadow root', async () => {
  const root = container.attachShadow({ mode: 'open' });
  root.innerHTML = `<video id="inner"></video><scrubline-waveform src="${url}" for="inner"></scrubline-waveform>`;
  root.querySelector('video')!.currentTime = 3;
  const waveform = root.querySelector('scrubline-waveform')!;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(waveform)).toMatchScreenshot('sine');
});

test('decodes in the worker it is given after it started drawing', async () => {
  container.innerHTML = `<scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
  const waveform = container.querySelector('scrubline-waveform')!;
  let made = 0;
  waveform.worker = () => {
    made++;
    return new Worker(new URL('../load/worker.ts', import.meta.url), { type: 'module' });
  };
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  expect(made).toBe(1);
});

test('lets CSS style its playhead', async () => {
  container.innerHTML = `
    <style>scrubline-waveform::part(playhead) { box-shadow: 0 0 0 2px gold }</style>
    <scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
  const waveform = container.querySelector('scrubline-waveform')!;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(waveform)).toMatchScreenshot('playhead-css');
});

test('restyles when its appearance is set after it is drawn', async () => {
  container.innerHTML = `<scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
  const waveform = container.querySelector('scrubline-waveform')!;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  waveform.appearance = styled;

  await expect.element(page.elementLocator(waveform)).toMatchScreenshot('styled');
});

test('fires seek, and keeps the media where it is when that is cancelled', async () => {
  container.innerHTML = `<scrubline-waveform src="${url}" for="player"></scrubline-waveform>`;
  const waveform = container.querySelector('scrubline-waveform')!;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));
  let time: number | undefined;
  waveform.addEventListener('seek', (event) => {
    event.preventDefault();
    time = event.time;
  });

  page.getByRole('slider', { name: 'Seek' }).element().focus();
  await userEvent.keyboard('{Home}');

  expect(time).toBe(0);
  expect(document.querySelector('video')!.currentTime).toBe(3);
});

test('takes no seek while readonly', async () => {
  container.innerHTML = `<scrubline-waveform src="${url}" for="player" readonly></scrubline-waveform>`;
  const waveform = container.querySelector('scrubline-waveform')!;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  expect(page.getByRole('slider').query()).toBeNull();

  waveform.readOnly = false;
  page.getByRole('slider', { name: 'Seek' }).element().focus();
  await userEvent.keyboard('{Home}');

  expect(waveform.hasAttribute('readonly')).toBe(false);
  expect(document.querySelector('video')!.currentTime).toBe(0);
});

test('fires error for a stream it cannot read, and reports it and a wrong for when nobody handles them', async () => {
  const noMedia = document.createElement('scrubline-waveform');
  noMedia.src = url;
  noMedia.htmlFor = 'nothing';
  const noStream = document.createElement('scrubline-waveform');
  noStream.src = missing;
  noStream.htmlFor = 'player';
  const reported: Error[] = [];
  const report = (event: ErrorEvent) => reported.push(event.error);
  window.addEventListener('error', report);
  const fired = new Promise((resolve) => noStream.addEventListener('error', (event) => resolve(event.error)));
  container.append(noMedia, noStream);
  const error = await fired;
  window.removeEventListener('error', report);

  expect(error).toBeInstanceOf(Error);
  expect(reported).toEqual([expect.objectContaining({ message: expect.stringContaining('for="nothing"') }), error]);
});
