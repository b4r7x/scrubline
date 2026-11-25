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
