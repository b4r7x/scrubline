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

// The muxed master also lists a cheaper I-frame playlist, its ranges past each segment's tables, as Apple's are.
function withIFrames(): void {
  const realFetch = window.fetch;
  onTestFinished(() => {
    window.fetch = realFetch;
  });
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    const { pathname } = new URL(response.url);
    let text: string | undefined;
    if (pathname === '/sine/muxed/master.m3u8') {
      text = `${await response.text()}\n#EXT-X-I-FRAME-STREAM-INF:BANDWIDTH=20000,RESOLUTION=160x90,CODECS="avc1.64000b",URI="90p/iframes.m3u8"\n`;
    } else if (pathname === '/sine/muxed/90p/iframes.m3u8') {
      const segments = ['s0.ts', 's1.ts', 's2.ts'].map((name) => `#EXTINF:2.000000,\n#EXT-X-BYTERANGE:18800@564\n${name}`);
      text = ['#EXTM3U', '#EXT-X-VERSION:4', '#EXT-X-TARGETDURATION:2', '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-I-FRAMES-ONLY', ...segments, '#EXT-X-ENDLIST', ''].join('\n');
    }
    if (text === undefined) {
      return response;
    }
    // prefetch.ts resolves the playlist's URIs against it, and a new Response has none.
    return Object.defineProperty(new Response(text), 'url', { value: response.url });
  };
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

  test(`decodes ${fixture} with dated playlists on its own clock`, async () => {
    dated();
    const video = await openVideo(`/sine/${fixture}/master.m3u8`);
    const frames = await collect(video.frames(video.starts));

    expect([video.starts, video.duration]).toEqual([[0, 2, 4], 6]);
    expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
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

test('takes the frames from the cheapest full video when a cheaper I-frame playlist is listed', async () => {
  withIFrames();
  const start = performance.now();
  const video = await openVideo('/sine/muxed/master.m3u8');
  const frames = await collect(video.frames(video.starts));

  expect(frames.map((frame) => frame.time)).toEqual([0, 2, 4]);
  expect(fetched(start)).not.toContain('/sine/muxed/90p/iframes.m3u8');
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
