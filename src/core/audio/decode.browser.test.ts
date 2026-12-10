import { expect, test, vi } from 'vitest';
import { rewrite } from '../hls/rewrite.fixture';
import { audioInfo, decodeAudio, openAudio } from './decode';

// Not cleared between tests: a request the test before left in flight can land after the clear.
function requests(start: number): PerformanceResourceTiming[] {
  return (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((entry) => entry.startTime >= start);
}

function fetched(start: number): string[] {
  return requests(start).map((entry) => new URL(entry.name).pathname);
}

const segment = /\/s\d+\.(m4s|ts)$/;

for (const [fixture, onlyFetched, reference, infoSegments] of [
  [
    'separate',
    'audio',
    ['/sine/separate/90p/playlist.m3u8', '/sine/separate/90p/init_3.mp4', '/sine/separate/90p/s0.m4s'],
    ['/sine/separate/90p/s0.m4s', '/sine/separate/audio/s0.m4s'],
  ],
  ['muxed', '90p', [], ['/sine/muxed/90p/s0.ts']],
] satisfies [string, string, string[], string[]][]) {
  test(`decodes the sine from ${fixture}, fetching ${onlyFetched}/ and the start of the cheapest video, each segment once and ahead`, async () => {
    const start = performance.now();
    const url = `/sine/${fixture}/master.m3u8`;
    let end = 0;
    let sampleRate = 0;
    let channelCount = 0;
    let sumOfSquares = 0;
    let values = 0;
    for await (const chunk of decodeAudio(url)) {
      sampleRate = chunk.sampleRate;
      channelCount = chunk.channels.length;
      end = chunk.timestamp + chunk.channels[0].length / chunk.sampleRate;
      for (const channel of chunk.channels) {
        for (const value of channel) {
          sumOfSquares += value * value;
        }
        values += channel.length;
      }
    }

    expect(sampleRate).toBe(48000);
    expect(channelCount).toBe(2);
    expect(end).toBeCloseTo(6, 1);
    expect(Math.sqrt(sumOfSquares / values)).toBeCloseTo(0.5 / Math.SQRT2, 2);
    const segments = fetched(start).filter((path) => path.startsWith('/sine/') && path !== url);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.filter((path) => !path.startsWith(`/sine/${fixture}/${onlyFetched}/`)).sort()).toEqual([...reference].sort());
    expect(segments).toEqual([...new Set(segments)]);
    const timings = requests(start)
      .filter((entry) => entry.name.includes(`/sine/${fixture}/${onlyFetched}/`) && segment.test(entry.name))
      .sort((a, b) => a.startTime - b.startTime);
    expect(timings.length).toBeGreaterThan(2);
    // The first segment is fetched alone; the rest overlap.
    for (let i = 2; i < timings.length; i++) {
      expect(timings[i].startTime).toBeLessThan(timings[i - 1].responseEnd);
    }
  });

  test(`tells the duration, sample rate and channels of ${fixture}`, async () => {
    const start = performance.now();
    const info = await audioInfo(`/sine/${fixture}/master.m3u8`);

    expect(info.duration).toBeCloseTo(6, 1);
    expect(info.sampleRate).toBe(48000);
    expect(info.channels).toBe(2);
    expect(fetched(start).filter((path) => segment.test(path)).sort()).toEqual(infoSegments);
  });

  test(`reads the duration and the audio of ${fixture} with one fetch of each playlist`, async () => {
    const start = performance.now();
    const audio = await openAudio(`/sine/${fixture}/master.m3u8`);
    let end = 0;
    for await (const chunk of audio.chunks) {
      end = chunk.timestamp + chunk.channels[0].length / chunk.sampleRate;
    }

    expect(await audio.duration()).toBeCloseTo(end, 1);
    const playlists = fetched(start).filter((path) => path.endsWith('.m3u8'));
    expect(playlists.length).toBeGreaterThan(1);
    expect(playlists).toEqual([...new Set(playlists)]);
  });

  test(`decodes the sine from ${fixture} with dated playlists on its own clock`, async () => {
    const url = `/sine/${fixture}/master.m3u8`;
    const decode = async () => {
      let first: number | undefined;
      let frames = 0;
      for await (const chunk of decodeAudio(url)) {
        first ??= chunk.timestamp;
        frames += chunk.channels[0].length;
      }
      return { first, frames };
    };
    const plain = await decode();

    // Each media playlist dated at its first segment, as a recording of a live stream often is.
    rewrite((text) => (text.includes('#EXTINF') ? text.replace('#EXTINF', '#EXT-X-PROGRAM-DATE-TIME:2026-01-01T00:00:00.000Z\n#EXTINF') : undefined));
    const withDate = await decode();

    expect(withDate).toEqual(plain);
    expect((await audioInfo(url)).duration).toBeCloseTo(6, 1);
    const audio = await openAudio(url);
    audio.close();
    expect(await audio.duration()).toBeCloseTo(6, 1);
  });
}

test("reads the cheapest video's start while the audio's init is on its way", async () => {
  const realFetch = globalThis.fetch;
  type Release = 'video' | 'timeout';
  let release: (reason: Release) => void;
  const gate = new Promise<Release>((resolve) => {
    release = resolve;
  });
  let releasedBy: Release | undefined;
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname;
    if (path === '/sine/separate/90p/playlist.m3u8') {
      release('video');
    }
    const response = await realFetch(input, init);
    if (path === '/sine/separate/audio/init_0.mp4') {
      const timer = setTimeout(() => release('timeout'), 1000);
      releasedBy = await gate;
      clearTimeout(timer);
    }
    return response;
  });
  try {
    for await (const _ of decodeAudio('/sine/separate/master.m3u8')) {
      break;
    }
  } finally {
    spy.mockRestore();
  }
  expect(releasedBy).toBe('video');
});

test('fetches the init segments whole, as a player does', async () => {
  const realFetch = globalThis.fetch;
  const inits: [string, string | null][] = [];
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname;
    if (/init_\d+\.mp4$/.test(path)) {
      inits.push([path, new Headers(input instanceof Request ? input.headers : init?.headers).get('Range')]);
    }
    return realFetch(input, init);
  });
  try {
    for await (const _ of decodeAudio('/sine/separate/master.m3u8')) {
    }
  } finally {
    spy.mockRestore();
  }
  expect(inits.sort(([a], [b]) => a.localeCompare(b))).toEqual([
    ['/sine/separate/90p/init_3.mp4', null],
    ['/sine/separate/audio/init_0.mp4', null],
  ]);
});

test("tells the decoded rate and channels of HE-AAC v2 in TS, not its header's", async () => {
  const info = await audioInfo('/sine/heaac/playlist.m3u8');

  expect(info.sampleRate).toBe(44100);
  expect(info.channels).toBe(2);
  expect(info.duration).toBeCloseTo(6, 0);
});

test('reads the audio the cheapest video plays with, when each variant has an audio group of its own', async () => {
  // The 90p variant plays the HE-AAC v2 fixture (44.1 kHz), the 360p one the 128k AAC (48 kHz).
  rewrite((_, url) =>
    url.endsWith('/sine/separate/master.m3u8')
      ? `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="lo",NAME="lo",DEFAULT=YES,URI="../heaac/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="hi",NAME="hi",DEFAULT=YES,URI="audio/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=60000,RESOLUTION=160x90,CODECS="avc1.64000b,mp4a.40.29",AUDIO="lo"
90p/playlist.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=500000,RESOLUTION=640x360,CODECS="avc1.64001e,mp4a.40.2",AUDIO="hi"
360p/playlist.m3u8
`
      : undefined,
  );

  expect((await audioInfo('/sine/separate/master.m3u8')).sampleRate).toBe(44100);
});

test('tells the duration a live stream lists so far', async () => {
  const info = await audioInfo(`/live/s${Math.random().toString(36).slice(2, 8)}/sine/separate/master.m3u8`);

  expect(info.duration).toBeCloseTo(2.005, 3);
});
