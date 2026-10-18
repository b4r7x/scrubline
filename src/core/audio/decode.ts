import { asc, AudioSampleSink, HLS_FORMATS, Input, UrlSource } from 'mediabunny';

export type AudioChunk = {
  timestamp: number;
  sampleRate: number;
  channels: Float32Array[];
};

// The lowest-bitrate audio track. A separate rendition has no bitrate and is then the only
// audio track Mediabunny lists, so it wins; in a muxed stream it's the cheapest variant.
export async function* decodeAudio(url: string): AsyncGenerator<AudioChunk> {
  const input = new Input({ source: new UrlSource(url), formats: HLS_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack({
      sortBy: async (track) => asc(await track.getBitrate()),
    });
    if (track === null) {
      throw new Error(`No audio track in ${url}`);
    }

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
