import { expect, test } from '@playwright/test';

// 6 s of a 0.5 sine at 48 kHz in buckets of 480 frames: 100 pairs a second, each bucket holding
// four periods of 440 Hz, so its min and max sit at ∓0.5. Medians, because the AAC priming and
// tail leave a few silent buckets at the ends and the 64k muxed audio overshoots in places.
for (const fixture of ['separate', 'muxed']) {
  test(`streams peaks of the sine from ${fixture}`, async ({ page }) => {
    await page.goto('/');

    const result = await page.evaluate(
      async ({ scrubline, url }) => {
        const { peaks }: typeof import('scrubline') = await import(scrubline);
        const mins: number[] = [];
        const maxes: number[] = [];
        const sampleRates = new Set<number>();
        let batches = 0;
        for await (const batch of peaks(url, 480)) {
          batches++;
          sampleRates.add(batch.sampleRate);
          for (let i = 0; i < batch.data.length; i += 2) {
            mins.push(batch.data[i]);
            maxes.push(batch.data[i + 1]);
          }
        }
        const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
        return {
          pairs: mins.length,
          batches,
          sampleRates: [...sampleRates],
          min: median(mins),
          max: median(maxes),
        };
      },
      { scrubline: '/@id/scrubline', url: `/sine/${fixture}/master.m3u8` },
    );

    expect(result.pairs / 100).toBeCloseTo(6, 1);
    expect(result.batches).toBeGreaterThan(1);
    expect(result.sampleRates).toEqual([48000]);
    expect(result.min).toBeCloseTo(-0.5, 1);
    expect(result.max).toBeCloseTo(0.5, 1);
  });
}
