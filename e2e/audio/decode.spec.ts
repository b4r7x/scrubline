import { expect, test } from '@playwright/test';

const decodeModule = `/@fs${new URL('../../src/core/audio/decode.ts', import.meta.url).pathname}`;

// The fixtures carry 6 s of a 0.5 sine, so the RMS is 0.5 / √2. RMS rather than the peak,
// because the 64k AAC of the muxed low variant overshoots to 0.7.
for (const [fixture, onlyFetched] of [
  ['separate', 'audio'],
  ['muxed', '90p'],
]) {
  test(`decodes the sine from ${fixture}, fetching only ${onlyFetched}/`, async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => fetched.push(new URL(request.url()).pathname));
    await page.goto('/');

    const result = await page.evaluate(
      async ({ decodeModule, url }) => {
        const { decodeAudio }: typeof import('../../src/core/audio/decode') = await import(decodeModule);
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
        return { end, sampleRate, channelCount, rms: Math.sqrt(sumOfSquares / values) };
      },
      { decodeModule, url: `/sine/${fixture}/master.m3u8` },
    );

    expect(result.sampleRate).toBe(48000);
    expect(result.channelCount).toBe(2);
    expect(result.end).toBeCloseTo(6, 1);
    expect(result.rms).toBeCloseTo(0.5 / Math.SQRT2, 2);
    const segments = fetched.filter(
      (path) => path.startsWith('/sine/') && path !== `/sine/${fixture}/master.m3u8`,
    );
    expect(segments.length).toBeGreaterThan(0);
    for (const path of segments) {
      expect(path).toMatch(`/sine/${fixture}/${onlyFetched}/`);
    }
  });
}
