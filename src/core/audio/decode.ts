import { asc, AudioSampleSink, HLS_FORMATS, Input, UrlSource, type InputAudioTrack } from 'mediabunny';
import { prefetchingSource } from './prefetch';
import type { AudioChunk, AudioInfo } from './types';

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
