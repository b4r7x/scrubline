import { HLS_FORMATS, Input, type InputTrack, type PathedSource } from 'mediabunny';

// With a date in the playlists, Mediabunny would put every timestamp on the Unix clock, and the library reads the stream's own clock, from 0.
export function hlsInput(source: PathedSource): Input {
  return new Input({ source, formats: HLS_FORMATS, formatOptions: { hls: { offsetTimestampsByDateTime: false } } });
}

export async function trackDuration(track: InputTrack, url: string): Promise<number> {
  const duration = await track.getDurationFromMetadata({ skipLiveWait: true });
  if (duration === null) {
    throw new Error(`No duration in the playlists of ${url}`);
  }
  return duration;
}
