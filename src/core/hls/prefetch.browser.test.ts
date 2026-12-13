import { expect, test, vi } from 'vitest';
import { decodeAudio } from '../audio/decode.ts';
import { openVideo } from '../video/decode.ts';
import { withIFrames } from './iframes.fixture.ts';
import { rewrite } from './rewrite.fixture.ts';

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

test('fetches each byte range of a VOD by its own range, and the next ones while the one before loads', async () => {
  // The separate fixture's audio, each file listed as a byte range of itself.
  const sizes: Record<string, number> = { 's0.m4s': 32414, 's1.m4s': 32679, 's2.m4s': 32788, 's3.m4s': 191 };
  rewrite((text, url) =>
    url.endsWith('/sine/separate/audio/playlist.m3u8')
      ? text.replace('URI="init_0.mp4"', 'URI="init_0.mp4",BYTERANGE="776@0"').replace(/^s\d\.m4s$/gm, (file) => `#EXT-X-BYTERANGE:${sizes[file]}@0\n${file}`)
      : undefined,
  );
  const realFetch = globalThis.fetch;
  const requested: string[] = [];
  let atSecond: string[] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(String(input), location.href).pathname;
    if (/^\/sine\/separate\/audio\/.+\.(mp4|m4s)$/.test(path)) {
      requested.push(`${path.split('/').pop()} ${new Headers(init?.headers).get('Range')}`);
    }
    const response = await realFetch(input, init);
    if (path.endsWith('/audio/s1.m4s')) {
      atSecond = [...requested];
    }
    return response;
  });
  let end = 0;
  try {
    for await (const chunk of decodeAudio('/sine/separate/master.m3u8')) {
      end = chunk.timestamp + chunk.channels[0].length / chunk.sampleRate;
    }
  } finally {
    spy.mockRestore();
  }

  expect(end).toBeCloseTo(6, 1);
  const exact = ['init_0.mp4 bytes=0-775', 's0.m4s bytes=0-32413', 's1.m4s bytes=0-32678', 's2.m4s bytes=0-32787', 's3.m4s bytes=0-190'];
  expect(requested.sort()).toEqual(exact);
  expect(atSecond.sort()).toEqual(exact);
});
