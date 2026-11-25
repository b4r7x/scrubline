import { expect, test } from 'vitest';
import { thumbnails } from './thumbnails';

const url = '/sine/separate/master.m3u8';

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const result: T[] = [];
  for await (const value of values) {
    result.push(value);
  }
  return result;
}

function pixels(image: ImageBitmap): Uint8ClampedArray {
  const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height).data;
}

test("takes a frame at the start of each segment, at the video's own size", async () => {
  const frames = await collect(thumbnails(url));

  expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
  expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
    [160, 90],
    [160, 90],
    [160, 90],
  ]);
});

test('takes one every interval, at the width asked', async () => {
  const frames = await collect(thumbnails(url, { width: 80, interval: 5 }));

  expect(frames).toHaveLength(2);
  expect(frames[0].time).toBeCloseTo(0);
  expect(frames[1].time).toBeCloseTo(5);
  expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
    [80, 45],
    [80, 45],
  ]);
});

for (const fixture of ['separate', 'muxed']) {
  test(`takes the frames ffmpeg takes at those times from ${fixture}`, async () => {
    const frames = await collect(thumbnails(`/sine/${fixture}/master.m3u8`));

    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
    for (const frame of frames) {
      const reference = await createImageBitmap(await (await fetch(`/sine/${fixture}/frames/${frame.time}.png`)).blob());
      expect([frame.image.width, frame.image.height], `at ${frame.time} s`).toEqual([reference.width, reference.height]);
      const a = pixels(frame.image);
      const b = pixels(reference);
      const max = a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - b[i])), 0);
      // The right frame is 12–13 off in blue (Chromium converts with 6-bit fixed point), its neighbours 249 or more.
      expect(max, `at ${frame.time} s`).toBeLessThanOrEqual(64);
    }
  });
}
