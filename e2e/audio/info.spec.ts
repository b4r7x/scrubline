import { expect, test } from '@playwright/test';

// audioInfo reads the playlists and at most the first segment, so it says what the decode will give
// without running it.
for (const fixture of ['separate', 'muxed']) {
  test(`tells the duration, sample rate and channels of ${fixture} without decoding it`, async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => fetched.push(new URL(request.url()).pathname));
    await page.goto('/');

    const info = await page.evaluate(
      async ({ scrubline, url }) => {
        const { audioInfo }: typeof import('scrubline') = await import(scrubline);
        return audioInfo(url);
      },
      { scrubline: '/@id/scrubline', url: `/sine/${fixture}/master.m3u8` },
    );

    expect(info.duration).toBeCloseTo(6, 1);
    expect(info.sampleRate).toBe(48000);
    expect(info.channels).toBe(2);
    const segments = fetched.filter((path) => /\/s\d+\.(m4s|ts)$/.test(path));
    expect(segments.length).toBeLessThanOrEqual(1);
  });
}
