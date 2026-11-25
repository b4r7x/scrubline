import { expect, test } from 'vitest';
import { decodeFrames } from './decode';

// Not cleared between tests: a request the test before left in flight can land after the clear.
function requests(start: number): PerformanceResourceTiming[] {
  return (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((entry) => entry.startTime >= start);
}

function fetched(start: number): string[] {
  return requests(start).map((entry) => new URL(entry.name).pathname);
}

async function collect<T>(values: AsyncIterable<T>): Promise<T[]> {
  const result: T[] = [];
  for await (const value of values) {
    result.push(value);
  }
  return result;
}

for (const [fixture, expected] of [
  ['separate', ['master.m3u8', '90p/playlist.m3u8', '90p/init_3.mp4', '90p/s0.m4s', '90p/s1.m4s', '90p/s2.m4s']],
  ['muxed', ['master.m3u8', '90p/playlist.m3u8', '90p/s0.ts', '90p/s1.ts', '90p/s2.ts']],
] satisfies [string, string[]][]) {
  test(`decodes a frame at each segment start of ${fixture}, fetching each segment of its cheapest video once`, async () => {
    const start = performance.now();
    const frames = await collect(decodeFrames(`/sine/${fixture}/master.m3u8`, (starts) => starts));

    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
    expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
      [160, 90],
      [160, 90],
      [160, 90],
    ]);
    expect(fetched(start).filter((path) => path.startsWith('/sine/')).sort()).toEqual(
      expected.map((path) => `/sine/${fixture}/${path}`).sort(),
    );
  });
}

test('gives the segment starts and the duration to pick the times from', async () => {
  let received: [number[], number] | undefined;
  const frames = await collect(
    decodeFrames('/sine/muxed/master.m3u8', (starts, duration) => {
      received = [starts, duration];
      return [];
    }),
  );

  expect(received).toEqual([[0, 2, 4], 6]);
  expect(frames).toEqual([]);
});

test('takes the frame at or before each time asked, at the width asked', async () => {
  const frames = await collect(decodeFrames('/sine/muxed/master.m3u8', () => [-1, 1, 4.99], 80));

  expect(frames).toHaveLength(2);
  expect(frames[0].time).toBeCloseTo(1);
  expect(frames[1].time).toBeCloseTo(4.96);
  expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
    [80, 45],
    [80, 45],
  ]);
});

test('rejects a stream without video', async () => {
  await expect(decodeFrames('/sine/separate/audio/playlist.m3u8', (starts) => starts).next()).rejects.toThrow(
    'No video track',
  );
});
