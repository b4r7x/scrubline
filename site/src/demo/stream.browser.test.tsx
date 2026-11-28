import { render } from 'solid-js/web';
import { expect, test } from 'vitest';
import { Stream } from './stream';

test('draws the waveform and the strip of a recording', async () => {
  render(() => <Stream src="/sine/muxed/master.m3u8" />, document.body);
  await expect
    .poll(() => [...document.querySelectorAll('output')].map((output) => output.textContent), { timeout: 10000 })
    .toEqual([expect.stringMatching(/^Drawn in \d+\.\d s$/), expect.stringMatching(/^Drawn in \d+\.\d s$/)]);
});
