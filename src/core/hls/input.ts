import { HLS_FORMATS, Input, type PathedSource } from 'mediabunny';

// With a date in the playlists, Mediabunny would put every timestamp on the Unix clock, and the library reads the stream's own clock, from 0.
export function hlsInput(source: PathedSource): Input {
  return new Input({ source, formats: HLS_FORMATS, formatOptions: { hls: { offsetTimestampsByDateTime: false } } });
}
