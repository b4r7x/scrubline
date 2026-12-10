import { createRoot } from 'react-dom/client';
import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Waveform } from './react';
import { styled } from '../draw/styled.fixture';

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

  await expect.element(page.elementLocator(container)).toMatchScreenshot('sine');
});

test('draws with the appearance it is given', async () => {
  await new Promise<void>((resolve) =>
    createRoot(container).render(<Waveform url={url} media={media} appearance={styled} onLoad={resolve} />),
  );

  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
});

test('restyles when its appearance changes', async () => {
  const root = createRoot(container);
  await new Promise<void>((resolve) => root.render(<Waveform url={url} media={media} onLoad={resolve} />));
  const canvas = container.querySelector('canvas');
  expect(canvas).not.toBeNull();

  root.render(<Waveform url={url} media={media} appearance={styled} />);

  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
  expect(container.querySelector('canvas')).toBe(canvas);
});

test('draws the new url under an appearance written inline', async () => {
  const root = createRoot(container);
  await new Promise<void>((resolve) =>
    root.render(<Waveform url={missing} media={media} appearance={{ ...styled }} onError={() => resolve()} />),
  );

  await new Promise<void>((resolve) =>
    root.render(<Waveform url={url} media={media} appearance={{ ...styled }} onLoad={resolve} />),
  );

  await expect.element(page.elementLocator(container)).toMatchScreenshot('styled');
});

test('decodes in the worker it is given', async () => {
  let made = 0;
  const worker = () => {
    made++;
    return new Worker(new URL('../load/worker.ts', import.meta.url), { type: 'module' });
  };
  await new Promise<void>((resolve) =>
    createRoot(container).render(<Waveform url={url} media={media} worker={worker} onLoad={resolve} />),
  );

  expect(made).toBe(1);
});

test('passes a seek to onSeek instead of seeking the media', async () => {
  let time: number | undefined;
  await new Promise<void>((resolve) =>
    createRoot(container).render(
      <Waveform url={url} media={media} onLoad={resolve} onSeek={(seeked) => (time = seeked)} />,
    ),
  );

  page.getByRole('slider', { name: 'Seek' }).element().focus();
  await userEvent.keyboard('{Home}');

  expect(time).toBe(0);
  expect(media.currentTime).toBe(3);
});

test('takes no seek while readOnly', async () => {
  await new Promise<void>((resolve) =>
    createRoot(container).render(<Waveform url={url} media={media} readOnly onLoad={resolve} />),
  );

  await page.elementLocator(container).click({ position: { x: 160, y: 50 } });

  expect(page.getByRole('slider').query()).toBeNull();
  expect(media.currentTime).toBe(3);
});

test('takes no seek once readOnly is set', async () => {
  const root = createRoot(container);
  await new Promise<void>((resolve) => root.render(<Waveform url={url} media={media} onLoad={resolve} />));
  const canvas = container.querySelector('canvas');
  expect(canvas).not.toBeNull();

  root.render(<Waveform url={url} media={media} readOnly />);

  await expect.element(page.getByRole('slider')).not.toBeInTheDocument();
  await page.elementLocator(container).click({ position: { x: 160, y: 50 } });
  expect(media.currentTime).toBe(3);
  expect(container.querySelector('canvas')).toBe(canvas);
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

test('appears with its appearance and readOnly from the start', async () => {
  let first: { height: number; slider: boolean } | undefined;
  const observer = new MutationObserver(() => {
    const canvas = container.querySelector('canvas');
    if (canvas !== null && first === undefined) {
      first = { height: canvas.offsetHeight, slider: container.querySelector('[role="slider"]') !== null };
    }
  });
  observer.observe(container, { childList: true, subtree: true });
  await new Promise<void>((resolve) =>
    createRoot(container).render(<Waveform url={url} media={media} appearance={{ height: 60 }} readOnly onLoad={resolve} />),
  );
  observer.disconnect();

  expect(first).toEqual({ height: 60, slider: false });
});
