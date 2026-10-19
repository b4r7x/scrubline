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

function openInput(url: string): Input {
  return new Input({ source: prefetchingSource(url), formats: HLS_FORMATS });
}

// Fetches the segments of a VOD playlist AHEAD at a time. Live playlists, byte ranges, init segments and keys
// go through UrlSource, as Mediabunny would fetch them itself.
function prefetchingSource(url: string): CustomPathedSource {
  const playlists = new Set<string>();
  const ahead = new Map<string, string[]>();
  const prefetched = new Map<string, Promise<ArrayBuffer>>();

  function read(text: string, base: string): void {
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
    } else if (text.includes('#EXT-X-ENDLIST') && !text.includes('#EXT-X-BYTERANGE')) {
      uris.forEach((uri, i) => ahead.set(uri, uris.slice(i + 1, i + 1 + AHEAD)));
    }
  }

  const source = new CustomPathedSource(new URL(url, location.href).href, async ({ path, isRoot }) => {
    const href = new URL(path).href;
    if (isRoot || playlists.has(href)) {
      const response = await fetchOk(href);
      const bytes = await response.arrayBuffer();
      read(new TextDecoder().decode(bytes), response.url);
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
  return source;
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

async function trackInfo(track: InputAudioTrack, url: string): Promise<AudioInfo> {
  const duration = await track.getDurationFromMetadata();
  if (duration === null) {
    throw new Error(`No duration in the playlists of ${url}`);
  }
  return { duration, sampleRate: await track.getSampleRate(), channels: await track.getNumberOfChannels() };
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
  const input = openInput(url);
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

// audioInfo and decodeAudio on one Input, so the playlists are fetched once; it closes when the chunks end.
export async function openAudio(url: string): Promise<{ info: AudioInfo; chunks: AsyncGenerator<AudioChunk> }> {
  const input = openInput(url);
  try {
    const track = await audioTrack(input, url);
    const info = await trackInfo(track, url);
    async function* chunks(): AsyncGenerator<AudioChunk> {
      try {
        yield* samples(track);
      } finally {
        input.dispose();
      }
    }
    return { info, chunks: chunks() };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
