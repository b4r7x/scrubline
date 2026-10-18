import { expect, test } from 'vitest';
import { audioInfo, decodeAudio } from './decode';

// Not cleared between tests: a request the test before left in flight can land after the clear.
function fetched(start: number): string[] {
  return performance
    .getEntriesByType('resource')
    .filter((entry) => entry.startTime >= start)
    .map((entry) => new URL(entry.name).pathname);
}

for (const [fixture, onlyFetched] of [
  ['separate', 'audio'],
  ['muxed', '90p'],
]) {
  test(`decodes the sine from ${fixture}, fetching only ${onlyFetched}/`, async () => {
    const start = performance.now();
    const url = `/sine/${fixture}/master.m3u8`;
    let end = 0;
    let sampleRate = 0;
    let channelCount = 0;
    let sumOfSquares = 0;
    let values = 0;
    for await (const chunk of decodeAudio(url)) {
      sampleRate = chunk.sampleRate;
      channelCount = chunk.channels.length;
      end = chunk.timestamp + chunk.channels[0].length / chunk.sampleRate;
      for (const channel of chunk.channels) {
        for (const value of channel) {
          sumOfSquares += value * value;
        }
        values += channel.length;
      }
    }

    expect(sampleRate).toBe(48000);
    expect(channelCount).toBe(2);
    expect(end).toBeCloseTo(6, 1);
    expect(Math.sqrt(sumOfSquares / values)).toBeCloseTo(0.5 / Math.SQRT2, 2);
    const segments = fetched(start).filter((path) => path.startsWith('/sine/') && path !== url);
    expect(segments.length).toBeGreaterThan(0);
    for (const path of segments) {
      expect(path).toMatch(`/sine/${fixture}/${onlyFetched}/`);
    }
  });

  test(`tells the duration, sample rate and channels of ${fixture} without decoding it`, async () => {
    const start = performance.now();
    const info = await audioInfo(`/sine/${fixture}/master.m3u8`);

    expect(info.duration).toBeCloseTo(6, 1);
    expect(info.sampleRate).toBe(48000);
    expect(info.channels).toBe(2);
    const segments = fetched(start).filter((path) => /\/s\d+\.(m4s|ts)$/.test(path));
    expect(segments.length).toBeLessThanOrEqual(1);
  });
}
