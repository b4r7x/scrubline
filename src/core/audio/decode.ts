import { asc, AudioSampleSink, prefer, type Input, type InputAudioTrack } from 'mediabunny';
import { hlsInput, trackDuration } from '../hls/input.ts';
import { prefetchingSource } from '../hls/prefetch.ts';
import { trim } from './trim.ts';
import type { AudioChunk, AudioInfo } from './types.ts';

// A separate audio rendition has no bitrate, so it's the one the cheapest video plays with.
async function audioTrack(input: Input, url: string): Promise<InputAudioTrack> {
  const video = await input.getPrimaryVideoTrack({ filter: async (track) => !(await track.hasOnlyKeyPackets()), sortBy: async (track) => asc(await track.getBitrate()) });
  const track = await input.getPrimaryAudioTrack({
    sortBy: async (track) => [prefer(video === null || track.canBePairedWith(video)), asc(await track.getBitrate())],
  });
  if (track === null) {
    throw new Error(`No audio track in ${url}`);
  }
  return track;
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

/** Decodes the audio an HLS stream's lowest-bitrate video plays with, or its lowest-bitrate audio when it has no video, yielding PCM chunks as they decode. On a live stream it keeps yielding as the playlist grows, until it ends. */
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
  const audio = await openAudio(url);
  try {
    const duration = await audio.duration();
    for await (const { sampleRate, channels } of audio.chunks) {
      return { duration, sampleRate, channels: channels.length };
    }
    throw new Error(`No audio samples in ${url}`);
  } finally {
    audio.close();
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
    return { duration, version: version(), chunks: samples(track), close: () => input.dispose() };
  } catch (error) {
    input.dispose();
    throw error;
  }
}
