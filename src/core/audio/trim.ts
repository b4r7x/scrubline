import type { AudioChunk } from './types.ts';

// Drops the frames before 0, where the AAC priming comes out now that 0 is the first video frame; undefined if none is left.
export function trim(chunk: AudioChunk): AudioChunk | undefined {
  const skip = Math.max(0, Math.round(-chunk.timestamp * chunk.sampleRate));
  if (skip >= chunk.channels[0].length) {
    return undefined;
  }
  return {
    timestamp: chunk.timestamp + skip / chunk.sampleRate,
    sampleRate: chunk.sampleRate,
    channels: chunk.channels.map((channel) => channel.subarray(skip)),
  };
}
