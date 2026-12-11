import { expect, test, vi } from 'vitest';
import { openVideo } from '../video/decode.ts';
import { withIFrames } from './iframes.fixture.ts';

// The timestamps of the frames the master's I-frame playlist gives at those times.
async function iframes(master: string, times: number[]): Promise<number[]> {
  const video = await openVideo(master);
  try {
    const result: number[] = [];
    for await (const frame of video.frames(times)) {
      result.push(frame.time);
    }
    return result;
  } finally {
    video.close();
  }
}

test("fetches an fMP4 I-frame playlist's init by its byte range alone", async () => {
  withIFrames();
  const realFetch = globalThis.fetch;
  const ranges: (string | null)[] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const path = new URL(String(input), location.href).pathname;
    if (path.endsWith('/90p/init_3.mp4')) {
      ranges.push(new Headers(init?.headers).get('Range'));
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
