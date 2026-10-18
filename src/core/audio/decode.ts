import { asc, AudioSampleSink, HLS_FORMATS, Input, UrlSource, type InputAudioTrack } from 'mediabunny';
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

/** Decodes the lowest-bitrate audio track of an HLS stream, yielding PCM chunks as they decode. */
export async function* decodeAudio(url: string): AsyncGenerator<AudioChunk> {
  const input = new Input({ source: new UrlSource(url), formats: HLS_FORMATS });
  try {
    const track = await audioTrack(input, url);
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
  } finally {
    input.dispose();
  }
}

/** Returns the duration, sample rate and channel count of the stream's audio without decoding it. */
export async function audioInfo(url: string): Promise<AudioInfo> {
  const input = new Input({ source: new UrlSource(url), formats: HLS_FORMATS });
  try {
    const track = await audioTrack(input, url);
    const duration = await track.getDurationFromMetadata();
    if (duration === null) {
      throw new Error(`No duration in the playlists of ${url}`);
    }
    return { duration, sampleRate: await track.getSampleRate(), channels: await track.getNumberOfChannels() };
  } finally {
    input.dispose();
  }
}
