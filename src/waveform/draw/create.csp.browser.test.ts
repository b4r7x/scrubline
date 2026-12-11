import { expect, test } from 'vitest';
import { createWaveform } from './create.ts';

// Its own file, since a policy can't be taken back and would stop the worker in the other tests.
test('draws on a page that may not start workers', async () => {
  const policy = document.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "worker-src 'none'";
  document.head.append(policy);
  document.body.innerHTML = '<video></video><div style="width: 640px"></div>';
  const waveform = createWaveform({
    container: document.querySelector('div')!,
    media: document.querySelector('video')!,
    url: '/sine/separate/master.m3u8',
  });

  const event = await new Promise<Event>((resolve) => {
    waveform.addEventListener('load', resolve);
    waveform.addEventListener('error', (error) => {
      error.preventDefault();
      resolve(error);
    });
  });

  expect(event.type).toBe('load');
});
