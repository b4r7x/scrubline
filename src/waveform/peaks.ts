import { decodeAudio } from '../core/audio/decode';
import type { AudioChunk } from '../core/audio/types';
import type { PeakBatch } from './types';

/** Yields min/max pairs of the stream's audio, one per samplesPerPeak frames, in batches as it decodes. */
export function peaks(url: string, samplesPerPeak: number): AsyncGenerator<PeakBatch> {
  return computePeaks(decodeAudio(url), samplesPerPeak);
}

// Averages channels and keeps a short last bucket, as audiowaveform does, so the two match value for value.
export async function* computePeaks(
  chunks: AsyncIterable<AudioChunk> | Iterable<AudioChunk>,
  samplesPerPeak: number,
): AsyncGenerator<PeakBatch> {
  let sampleRate = 0;
  let min = Infinity;
  let max = -Infinity;
  let count = 0;

  for await (const chunk of chunks) {
    const { channels } = chunk;
    sampleRate = chunk.sampleRate;
    const batch: number[] = [];
    for (let frame = 0; frame < channels[0].length; frame++) {
      let sample = 0;
      for (const channel of channels) {
        sample += channel[frame];
      }
      sample /= channels.length;

      min = Math.min(min, sample);
      max = Math.max(max, sample);
      if (++count === samplesPerPeak) {
        batch.push(min, max);
        min = Infinity;
        max = -Infinity;
        count = 0;
      }
    }
    if (batch.length > 0) {
      yield { sampleRate, data: batch };
    }
  }

  if (count > 0) {
    yield { sampleRate, data: [min, max] };
  }
}
