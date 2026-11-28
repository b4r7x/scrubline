import { CanvasSink } from 'mediabunny';
import { expect, test, vi } from 'vitest';
import { withIFrames } from './iframes.fixture';
import { hlsInput } from './input';
import { prefetchingSource } from './prefetch';

// The timestamps of the frames the master's I-frame playlist gives at those times.
async function iframes(master: string, times: number[]): Promise<number[]> {
  const input = hlsInput(prefetchingSource(master).source);
  try {
    const tracks = await input.getVideoTracks();
    const keyOnly = await Promise.all(tracks.map((track) => track.hasOnlyKeyPackets()));
    const result: number[] = [];
    for await (const canvas of new CanvasSink(tracks[keyOnly.indexOf(true)]).canvasesAtTimestamps(times)) {
      result.push(canvas!.timestamp);
    }
    return result;
  } finally {
    input.dispose();
  }
}

test("decodes a TS I-frame playlist, fetching each I-frame with its file's tables", async () => {
  withIFrames();

  expect(await iframes('/sine/muxed/master.m3u8', [0, 2, 4])).toEqual([0, 2, 4]);
});

test("fetches an fMP4 I-frame playlist's init by its byte range alone", async () => {
  withIFrames();
  const realFetch = globalThis.fetch;
  const ranges: (string | null)[] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname;
    if (path.endsWith('/90p/init_3.mp4')) {
      ranges.push(new Headers(input instanceof Request ? input.headers : init?.headers).get('Range'));
    }
    return realFetch(input, init);
  });
  try {
    expect(await iframes('/sine/separate/master.m3u8', [0, 2, 4])).toEqual([0, 2, 4]);
  } finally {
    spy.mockRestore();
  }
  expect(ranges.filter((range) => range !== null)).toEqual(['bytes=0-844']);
});
