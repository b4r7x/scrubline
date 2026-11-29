import { asc, AudioSampleSink, UrlSource, type Input, type InputAudioTrack } from 'mediabunny';
import { hlsInput } from '../hls/input';
import { prefetchingSource } from '../hls/prefetch';
import { trim } from './trim';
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
  const duration = await track.getDurationFromMetadata({ skipLiveWait: true });
  if (duration === null) {
    throw new Error(`No duration in the playlists of ${url}`);
  }
  return duration;
}

async function* samples(track: InputAudioTrack): AsyncGenerator<AudioChunk> {
  // Starts Mediabunny's read of the cheapest video's start now, alongside the audio's init, which the sink reads first.
  void track.getFirstTimestamp().catch(() => {});
  for await (const sample of new AudioSampleSink(track).samples()) {
    const channels: Float32Array[] = [];
    for (let planeIndex = 0; planeIndex < sample.numberOfChannels; planeIndex++) {
      const plane = new Float32Array(sample.numberOfFrames);
      sample.copyTo(plane, { planeIndex, format: 'f32-planar' });
      channels.push(plane);
    }
    sample.close();
    const chunk = trim({ timestamp: sample.timestamp, sampleRate: sample.sampleRate, channels });
    if (chunk !== undefined) {
      yield chunk;
    }
  }
}

/** Decodes the lowest-bitrate audio track of an HLS stream, yielding PCM chunks as they decode. On a live stream it keeps yielding as the playlist grows, until it ends. */
export async function* decodeAudio(url: string): AsyncGenerator<AudioChunk> {
  const input = hlsInput(prefetchingSource(url).source);
  try {
    yield* samples(await audioTrack(input, url));
  } finally {
    input.dispose();
  }
}

/** Returns the duration, sample rate and channel count of the stream's audio, decoding its first sample for the rate and channels. On a live stream, the duration its playlists list so far. */
export async function audioInfo(url: string): Promise<AudioInfo> {
  // Without prefetching: it decodes one sample.
  const input = hlsInput(new UrlSource(url));
  try {
    const track = await audioTrack(input, url);
    const duration = await trackDuration(track, url);
    for await (const sample of new AudioSampleSink(track).samples()) {
      const { sampleRate, numberOfChannels: channels } = sample;
      sample.close();
      return { duration, sampleRate, channels };
    }
    throw new Error(`No audio samples in ${url}`);
  } finally {
    input.dispose();
  }
}

// decodeAudio and the duration on one Input, so each playlist is fetched once; the duration and version need no segment.
export async function openAudio(url: string): Promise<{
  duration: () => Promise<number>;
  version: string | undefined;
  chunks: AsyncGenerator<AudioChunk>;
  close: () => void;
}> {
  const { source, version } = prefetchingSource(url);
  const input = hlsInput(source);
  try {
    const track = await audioTrack(input, url);
    const duration = () => trackDuration(track, url);
    // Fetches the track's playlist now, so the version has it.
    await duration();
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
