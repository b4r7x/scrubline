import { expect, onTestFinished, test } from 'vitest';
import { openVideo } from './decode';

// Not cleared between tests: a request the test before left in flight can land after the clear.
function fetched(start: number): string[] {
  return (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
    .filter((entry) => entry.startTime >= start)
    .map((entry) => new URL(entry.name).pathname)
    .filter((path) => path.startsWith('/sine/'))
    .sort();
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
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const frames = await collect(video.frames(video.starts));

    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
    expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
      [160, 90],
      [160, 90],
      [160, 90],
    ]);
    expect(fetched(start)).toEqual(expected.map((path) => `/sine/${fixture}/${path}`).sort());
  });

  test(`opens the cheapest video of ${fixture} from its playlists alone`, async () => {
    const start = performance.now();
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const opensIn = performance.now() - start;
    // A segment read started at the open, and not waited for, is fetched by then.
    await new Promise((resolve) => setTimeout(resolve, 3 * opensIn + 100));

    expect([video.starts, video.duration]).toEqual([[0, 2, 4], 6]);
    expect(fetched(start)).toEqual([`/sine/${fixture}/90p/playlist.m3u8`, `/sine/${fixture}/master.m3u8`]);
    expect(await collect(video.frames([]))).toEqual([]);
    await expect(collect(video.frames([0]))).rejects.toThrow('Input has been disposed');
  });
}

test("opens a relative url by the page's <base>", async () => {
  const base = document.head.appendChild(document.createElement('base'));
  base.href = '/sine/muxed/';
  onTestFinished(() => base.remove());

  const video = await openVideo('master.m3u8');

  expect(video.starts).toEqual([0, 2, 4]);
  video.close();
});

test('takes the frame at or before each time asked, at the width asked', async () => {
  const video = await openVideo('/sine/muxed/master.m3u8');
  const frames = await collect(video.frames([-1, 1, 4.99], 80));

  expect(frames).toHaveLength(2);
  expect(frames[0].time).toBeCloseTo(1);
  expect(frames[1].time).toBeCloseTo(4.96);
  expect(frames.map((frame) => [frame.image.width, frame.image.height])).toEqual([
    [80, 45],
    [80, 45],
  ]);
});

test('rejects a stream without video', async () => {
  await expect(openVideo('/sine/separate/audio/playlist.m3u8')).rejects.toThrow('No video track');
});
