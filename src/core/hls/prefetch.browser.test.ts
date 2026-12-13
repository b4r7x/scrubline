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

// The byte sizes of the separate fixture's audio segments.
const sizes: Record<string, number> = { 's0.m4s': 32414, 's1.m4s': 32679, 's2.m4s': 32788, 's3.m4s': 191 };

test('fetches each byte range of a VOD by its own range, and the next ones while the one before loads', async () => {
  // The separate fixture's audio, each file listed as a byte range of itself.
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

test('fetches byte ranges past the HTTP cache, and whole files through it', async () => {
  // URLs new to the cache each run: no whole copy of a segment, and no earlier run, can answer for them.
  const query = `?${Math.random().toString(36).slice(2, 8)}`;
  rewrite((text, url) =>
    url.endsWith('/sine/separate/audio/playlist.m3u8')
      ? text.replace('init_0.mp4', `init_0.mp4${query}`).replace(/^s\d\.m4s$/gm, (file) => `#EXT-X-BYTERANGE:${sizes[file]}@0\n${file}${query}`)
      : undefined,
  );
  for await (const _ of decodeAudio('/sine/separate/master.m3u8')) {}

  // force-cache takes any copy the HTTP cache holds; without one the server answers, with bytes on the wire.
  async function answeredBy(file: string, range?: string): Promise<string> {
    const url = new URL(`/sine/separate/audio/${file}${query}`, location.href).href;
    await (await fetch(url, { cache: 'force-cache', headers: range === undefined ? {} : { Range: range } })).arrayBuffer();
    const [entry] = (performance.getEntriesByName(url) as PerformanceResourceTiming[]).slice(-1);
    return `${file} ${entry.transferSize === 0 ? 'cache' : 'server'}`;
  }
  const answers = [await answeredBy('init_0.mp4')];
  for (const [file, size] of Object.entries(sizes)) {
    answers.push(await answeredBy(file, `bytes=0-${size - 1}`));
  }
  expect(answers).toEqual(['init_0.mp4 cache', 's0.m4s server', 's1.m4s server', 's2.m4s server', 's3.m4s server']);
});

// The separate fixture's audio listed as byte ranges of one file, as Apple lists its main.mp4, from a server that ignores Range.
function joinedAudio(): void {
  const file = `/joined/sine/separate/audio/init_0.mp4,${Object.keys(sizes).join(',')}`;
  rewrite((text, url) => {
    if (!url.endsWith('/sine/separate/audio/playlist.m3u8')) {
      return undefined;
    }
    let offset = 776;
    return text.replace('URI="init_0.mp4"', `URI="${file}",BYTERANGE="776@0"`).replace(/^s\d\.m4s$/gm, (segment) => {
      const range = `#EXT-X-BYTERANGE:${sizes[segment]}@${offset}\n${file}`;
      offset += sizes[segment];
      return range;
    });
  });
}

test('decodes the same audio when the server answers each byte range with the whole file', async () => {
  async function decoded(): Promise<number[][]> {
    const chunks: number[][] = [];
    for await (const { timestamp, channels } of decodeAudio('/sine/separate/master.m3u8')) {
      chunks.push([timestamp, ...channels.flatMap((channel) => [...channel])]);
    }
    return chunks;
  }
  const expected = await decoded();
  joinedAudio();
  expect(await decoded()).toEqual(expected);
});

test('asks no more for a file once it answered a byte range with all of it', async () => {
  joinedAudio();
  const realFetch = globalThis.fetch;
  const requested: (string | null)[] = [];
  let atFirst: (string | null)[] | undefined;
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const joined = String(input).includes('/joined/');
    if (joined) {
      requested.push(new Headers(init?.headers).get('Range'));
    }
    const response = await realFetch(input, init);
    if (joined) {
      atFirst ??= [...requested];
    }
    return response;
  });
  try {
    for await (const _ of decodeAudio('/sine/separate/master.m3u8')) {}
  } finally {
    spy.mockRestore();
  }
  expect(requested).toEqual(atFirst);
});

test("takes each TS I-frame with its file's head when the server answers their byte ranges with the whole file", async () => {
  withIFrames();
  const { fetch } = window;
  window.fetch = (input, init) => fetch(String(input).includes('/sine/muxed/90p/all.ts') ? '/joined/sine/muxed/90p/s0.ts,s1.ts,s2.ts' : input, init);
  expect(await iframes('/sine/muxed/master.m3u8', [0, 2, 4])).toEqual([0, 2, 4]);
});
