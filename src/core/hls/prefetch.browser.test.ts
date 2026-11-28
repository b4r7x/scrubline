import { CanvasSink } from 'mediabunny';
import { expect, test, vi } from 'vitest';
import { withIFrames } from './iframes.fixture';
import { hlsInput } from './input';
import { prefetchingSource } from './prefetch';

// The timestamps of the frames the master's I-frame playlist gives at those times.
async function iframes(master: string, times: number[]): Promise<number[]> {
  const { source, ask } = prefetchingSource(master);
  const input = hlsInput(source);
  try {
    const tracks = await input.getVideoTracks();
    const keyOnly = await Promise.all(tracks.map((track) => track.hasOnlyKeyPackets()));
    const track = tracks[keyOnly.indexOf(true)];
    // Reads its playlist first, as openVideo does, so the source knows where the I-frames start.
    await track.getDurationFromMetadata();
    const result: number[] = [];
    for await (const canvas of new CanvasSink(track).canvasesAtTimestamps(ask(times))) {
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

test('takes the I-frame at or before each time asked', async () => {
  withIFrames();

  expect(await iframes('/sine/muxed/master.m3u8', [1, 3, 4.5])).toEqual([0, 2, 4]);
  expect(await iframes('/sine/separate/master.m3u8', [1, 3, 4.5])).toEqual([0, 2, 4]);
});

test('fetches the next I-frames asked while the first one loads', async () => {
  withIFrames();
  const realFetch = globalThis.fetch;
  const requested: string[] = [];
  let atFirst: string[] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (/\.m4s#/.test(url)) {
      requested.push(new URL(url).pathname);
    }
    const response = await realFetch(input, init);
    if (url.includes('/s0.m4s#')) {
      atFirst = [...requested];
    }
    return response;
  });
  try {
    expect(await iframes('/sine/separate/master.m3u8', [0, 4])).toEqual([0, 4]);
  } finally {
    spy.mockRestore();
  }
  expect(atFirst.sort()).toEqual(['/sine/separate/90p/s0.m4s', '/sine/separate/90p/s2.m4s']);
});
