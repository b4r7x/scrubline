import { expect, test } from 'vitest';
import { peaks } from './peaks.ts';

test.each(['separate', 'muxed'])('gives the peaks audiowaveform gives for the sine from %s', async (fixture) => {
  const reference: { data: number[] } = await (await fetch(`/sine/${fixture}/peaks.json`)).json();
  const values: number[] = [];
  for await (const batch of peaks(`/sine/${fixture}/master.m3u8`, 480)) {
    values.push(...batch.data);
  }

  expect(values).toHaveLength(reference.data.length);
  // audiowaveform reads 16-bit samples, each channel rounded before the two are averaged.
  const worst = Math.max(...values.map((value, i) => Math.abs(value * 32768 - reference.data[i])));
  expect(worst).toBeLessThanOrEqual(2);
});
