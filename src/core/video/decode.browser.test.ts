import { expect, onTestFinished, test, vi } from 'vitest';
import { withIFrames } from '../hls/iframes.fixture';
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

// Each media playlist dated at its first segment, as a recording of a live stream often is.
function dated(): void {
  const realFetch = window.fetch;
  onTestFinished(() => {
    window.fetch = realFetch;
  });
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    const text = response.url.endsWith('.m3u8') ? await response.clone().text() : '';
    if (!text.includes('#EXTINF')) {
      return response;
    }
    const changed = new Response(text.replace('#EXTINF', '#EXT-X-PROGRAM-DATE-TIME:2026-01-01T00:00:00.000Z\n#EXTINF'));
    // prefetch.ts resolves the playlist's URIs against it, and a new Response has none.
    Object.defineProperty(changed, 'url', { value: response.url });
    return changed;
  };
}

for (const [fixture, expected] of [
  ['separate', ['master.m3u8', '90p/playlist.m3u8', '90p/init_3.mp4', '90p/s0.m4s', '90p/s1.m4s', '90p/s2.m4s']],
  ['muxed', ['master.m3u8', '90p/playlist.m3u8', '90p/s0.ts', '90p/s1.ts', '90p/s2.ts']],
] satisfies [string, string[]][]) {
  test(`decodes a frame at each segment start of ${fixture}, fetching each segment of its cheapest video once`, async () => {
    const start = performance.now();
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const frames = await collect(video.frames(video.starts()));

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

    expect([video.starts(), video.duration]).toEqual([[0, 2, 4], 6]);
    expect(fetched(start)).toEqual([`/sine/${fixture}/90p/playlist.m3u8`, `/sine/${fixture}/master.m3u8`]);
  });

  test(`decodes ${fixture} with dated playlists on its own clock`, async () => {
    dated();
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const frames = await collect(video.frames(video.starts()));

    expect([video.starts(), video.duration]).toEqual([[0, 2, 4], 6]);
    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
  });
}

test("opens a relative url by the page's <base>", async () => {
  const base = document.head.appendChild(document.createElement('base'));
  base.href = '/sine/muxed/';
  onTestFinished(() => base.remove());

  const video = await openVideo('master.m3u8');

  expect(video.starts()).toEqual([0, 2, 4]);
  video.close();
});

test('opens a live stream at what it lists so far', async () => {
  const video = await openVideo(`/live/s${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`);
  video.close();

  expect([video.starts(), video.duration]).toEqual([[0], 2]);
});

for (const fixture of ['separate', 'muxed']) {
  test(`takes the frames of ${fixture} from its I-frame playlist, each the I-frame at or before the time asked`, async () => {
    withIFrames();
    const spy = vi.spyOn(window, 'fetch');
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const frames = await collect(video.frames([1, 3]));

    expect(frames.map((frame) => frame.time)).toEqual([0, 2]);
    expect(spy.mock.calls.filter(([, init]) => new Headers(init?.headers).has('Range'))).not.toEqual([]);
  });

  test(`opens the I-frame playlist of ${fixture} from its playlists alone, with the full video's duration and segment starts`, async () => {
    withIFrames();
    // Its I-frame playlist then says its I-frames start at 0, 1 and 4, not at the segment starts.
    const inner = window.fetch;
    window.fetch = async (input, init) => {
      const response = await inner(input, init);
      if (!response.url.endsWith('/iframes.m3u8')) {
        return response;
      }
      const changed = new Response((await response.text()).replace('#EXTINF:2,', '#EXTINF:1,').replace('#EXTINF:2,', '#EXTINF:3,'));
      return Object.defineProperty(changed, 'url', { value: response.url });
    };
    const start = performance.now();
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const opensIn = performance.now() - start;
    await new Promise((resolve) => setTimeout(resolve, 3 * opensIn + 100));

    expect([video.starts(), video.duration]).toEqual([[0, 2, 4], 6]);
    expect(fetched(start)).toEqual([`/sine/${fixture}/90p/iframes.m3u8`, `/sine/${fixture}/90p/playlist.m3u8`, `/sine/${fixture}/master.m3u8`]);
    video.close();
  });
}

test('takes the frames of an I-frame playlist given alone', async () => {
  withIFrames();
  const video = await openVideo('/sine/muxed/90p/iframes.m3u8');
  const frames = await collect(video.frames([1, 3]));

  expect([video.duration, frames.map((frame) => frame.time)]).toEqual([5.96, [0, 2]]);
});

test('takes two times on one I-frame from the full video', async () => {
  withIFrames();
  const video = await openVideo('/sine/muxed/master.m3u8');
  const frames = await collect(video.frames([1, 1.5]));

  expect(frames).toHaveLength(2);
  expect(frames[0].time).toBeCloseTo(1);
  expect(frames[1].time).toBeCloseTo(1.48);
});

test("takes a live stream's frames from its full video, I-frames or not", async () => {
  withIFrames();
  const live = `/live/s${Math.random().toString(36).slice(2, 8)}/sine/muxed/90p/playlist.m3u8`;
  const inner = window.fetch;
  window.fetch = (input, init) => inner(String(input).endsWith('/sine/muxed/90p/playlist.m3u8') ? live : input, init);
  const video = await openVideo('/sine/muxed/master.m3u8');
  const frames = await collect(video.frames([1]));
  video.close();

  expect(frames.map((frame) => frame.time)).toEqual([expect.closeTo(1)]);
});

test('gives frames from one open more than once, until closed', async () => {
  const video = await openVideo('/sine/separate/master.m3u8');
  const first = await collect(video.frames([0]));
  const again = await collect(video.frames([2]));
  video.close();

  expect([first, again].map((frames) => frames.map((frame) => frame.time))).toEqual([[0], [2]]);
  await expect(collect(video.frames([0]))).rejects.toThrow('Input has been disposed');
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
