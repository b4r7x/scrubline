import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { styled } from '../draw/styled.fixture.ts';

const url = '/sine/separate/master.m3u8';
const missing = '/missing/master.m3u8';

// Its own file, so nothing has defined the element yet.
test('follows src, for, appearance and worker set before it is defined', async () => {
  document.body.innerHTML = '<video id="player"></video><div style="width: 640px"></div>';
  document.querySelector('video')!.currentTime = 3;
  const waveform = document.createElement('scrubline-waveform');
  waveform.htmlFor = 'player';
  waveform.src = missing;
  waveform.appearance = styled;
  let made = 0;
  waveform.worker = () => {
    made++;
    return new Worker(new URL('../load/worker.ts', import.meta.url), { type: 'module' });
  };
  document.querySelector('div')!.append(waveform);
  await import('./element.ts');
  waveform.src = url;
  await new Promise((resolve) => waveform.addEventListener('load', resolve));

  await expect.element(page.elementLocator(waveform)).toMatchScreenshot('styled');
  // One worker for each src.
  expect(made).toBe(2);
});
