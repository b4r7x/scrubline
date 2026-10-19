import {
  asc,
  AudioSampleSink,
  BufferSource,
  CustomPathedSource,
  HLS_FORMATS,
  Input,
  UrlSource,
  type InputAudioTrack,
} from 'mediabunny';
import type { AudioChunk, AudioInfo } from './types';

// Mediabunny asks for a segment only once it has read the one before, so each round trip adds up.
const AHEAD = 4;

// Fetches the segments of a VOD playlist AHEAD at a time. Live playlists, byte ranges, init segments and keys
// go through UrlSource, as Mediabunny would fetch them itself. version() gives the playlists read so far,
// or undefined when one of them is live.
function prefetchingSource(url: string): { source: CustomPathedSource; version: () => string | undefined } {
  const playlists = new Set<string>();
  const read: string[] = [];
  let live = false;
  const ahead = new Map<string, string[]>();
  const prefetched = new Map<string, Promise<ArrayBuffer>>();

  function parse(text: string, base: string): void {
    read.push(`${base}\n${text}`);
    const master = text.includes('#EXT-X-STREAM-INF');
    const uris: string[] = [];
    for (const line of text.split('\n')) {
      const uri = master && line.startsWith('#EXT-X-MEDIA:') ? /URI="([^"]+)"/.exec(line)?.[1] : line.trim();
      if (uri && !uri.startsWith('#')) {
        uris.push(new URL(uri, base).href);
      }
    }
    if (master) {
      for (const uri of uris) {
        playlists.add(uri);
      }
    } else if (!text.includes('#EXT-X-ENDLIST')) {
      live = true;
    } else if (!text.includes('#EXT-X-BYTERANGE')) {
      uris.forEach((uri, i) => ahead.set(uri, uris.slice(i + 1, i + 1 + AHEAD)));
    }
  }

  const source = new CustomPathedSource(new URL(url, location.href).href, async ({ path, isRoot }) => {
    const href = new URL(path).href;
    if (isRoot || playlists.has(href)) {
      const response = await fetchOk(href);
      const bytes = await response.arrayBuffer();
      parse(new TextDecoder().decode(bytes), response.url);
      if (isRoot) {
        source.rootPath = response.url;
      }
      // A PathedSource, so Mediabunny resolves the playlist's URIs against where it was redirected to.
      return new CustomPathedSource(response.url, () => new BufferSource(bytes));
    }
    const following = ahead.get(href);
    if (following === undefined) {
      return new UrlSource(href);
    }
    for (const next of following) {
      if (!prefetched.has(next)) {
        const bytes = fetchOk(next).then((response) => response.arrayBuffer());
        // It fails for whoever takes it. Once the Input is disposed nobody does, and that's no unhandled rejection.
        bytes.catch(() => {});
        prefetched.set(next, bytes);
      }
    }
    const bytes = prefetched.get(href) ?? fetchOk(href).then((response) => response.arrayBuffer());
    prefetched.delete(href);
    return new BufferSource(await bytes);
  });
  return { source, version: () => (live ? undefined : read.join('\n')) };
}

async function fetchOk(href: string): Promise<Response> {
  const response = await fetch(href);
  if (!response.ok) {
    throw new Error(`Error fetching ${href}: ${response.status} ${response.statusText}`);
  }
  return response;
}

// A separate audio rendition has no bitrate, but then it's the only audio track Mediabunny lists.
async function audioTrack(input: Input, url: string): Promise<InputAudioTrack> {
  const track = await input.getPrimaryAudioTrack({
    sortBy: async (track) => asc(await track.getBitrate()),
  });
  if (track === null) {
    throw new Error(`No audio track in ${url}`);
  }
  return track;
}

async function trackDuration(track: InputAudioTrack, url: string): Promise<number> {
  const duration = await track.getDurationFromMetadata();
  if (duration === null) {
    throw new Error(`No duration in the playlists of ${url}`);
  }
  return duration;
}

async function trackInfo(track: InputAudioTrack, url: string): Promise<AudioInfo> {
  return {
    duration: await trackDuration(track, url),
    sampleRate: await track.getSampleRate(),
    channels: await track.getNumberOfChannels(),
  };
}

async function* samples(track: InputAudioTrack): AsyncGenerator<AudioChunk> {
  for await (const sample of new AudioSampleSink(track).samples()) {
    const channels: Float32Array[] = [];
    for (let planeIndex = 0; planeIndex < sample.numberOfChannels; planeIndex++) {
      const plane = new Float32Array(sample.numberOfFrames);
      sample.copyTo(plane, { planeIndex, format: 'f32-planar' });
      channels.push(plane);
    }
    sample.close();
    yield { timestamp: sample.timestamp, sampleRate: sample.sampleRate, channels };
  }
}

/** Decodes the lowest-bitrate audio track of an HLS stream, yielding PCM chunks as they decode. */
export async function* decodeAudio(url: string): AsyncGenerator<AudioChunk> {
  const input = new Input({ source: prefetchingSource(url).source, formats: HLS_FORMATS });
  try {
    yield* samples(await audioTrack(input, url));
  } finally {
    input.dispose();
  }
}

/** Returns the duration, sample rate and channel count of the stream's audio without decoding it. */
export async function audioInfo(url: string): Promise<AudioInfo> {
  // Without prefetching: it reads one segment at most.
  const input = new Input({ source: new UrlSource(url), formats: HLS_FORMATS });
  try {
    return await trackInfo(await audioTrack(input, url), url);
  } finally {
    input.dispose();
  }
}

// The duration and decodeAudio on one Input, so the playlists are fetched once. The duration and version come
// from the playlists alone, and the Input closes when the chunks end or on close().
export async function openAudio(url: string): Promise<{
  duration: number;
  version: string | undefined;
  chunks: AsyncGenerator<AudioChunk>;
  close: () => void;
}> {
  const { source, version } = prefetchingSource(url);
  const input = new Input({ source, formats: HLS_FORMATS });
  try {
    const track = await audioTrack(input, url);
    const duration = await trackDuration(track, url);
    async function* chunks(): AsyncGenerator<AudioChunk> {
      try {
        yield* samples(track);
      } finally {
        input.dispose();
      }
    }
    return { duration, version: version(), chunks: chunks(), close: () => input.dispose() };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
