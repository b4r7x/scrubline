import { decodeAudio } from '../../core/audio/decode.ts';
import type { AudioChunk } from '../../core/audio/types.ts';
import type { PeakBatch } from '../types.ts';

/** Yields min/max pairs of the stream's audio, one per samplesPerPeak frames, in batches as it decodes. On a live stream it keeps yielding as the playlist grows, until it ends. */
export function peaks(url: string, samplesPerPeak: number): AsyncGenerator<PeakBatch> {
  return computePeaks(decodeAudio(url), samplesPerPeak);
}

// Clips each channel to [-1, 1] and averages them, and keeps a short last bucket, as audiowaveform does from 16-bit audio, so the two match value for value.
export async function* computePeaks(
  chunks: AsyncIterable<AudioChunk> | Iterable<AudioChunk>,
  samplesPerPeak: number,
): AsyncGenerator<PeakBatch> {
  let sampleRate = 0;
  const bucket: Bucket = { min: Infinity, max: -Infinity, count: 0 };
  let sums = new Float64Array(0);

  for await (const chunk of chunks) {
    sampleRate = chunk.sampleRate;
    if (sums.length < chunk.channels[0].length) {
      sums = new Float64Array(chunk.channels[0].length);
    }
    const batch = bucketPairs(chunk.channels, sums, bucket, samplesPerPeak);
    if (batch.length > 0) {
      yield { sampleRate, data: batch };
    }
  }

  if (bucket.count > 0) {
    yield { sampleRate, data: [bucket.min, bucket.max] };
  }
}

type Bucket = { min: number; max: number; count: number };

// Outside the generator, where Firefox and Safari loop several times slower; channel by channel, twice as fast again.
function bucketPairs(channels: Float32Array[], sums: Float64Array, bucket: Bucket, samplesPerPeak: number): number[] {
  const length = channels[0].length;
  sums.fill(0, 0, length);
  for (const channel of channels) {
    for (let frame = 0; frame < length; frame++) {
      sums[frame] += Math.min(Math.max(channel[frame], -1), 1);
    }
  }
  let { min, max, count } = bucket;
  const pairs: number[] = [];
  for (let frame = 0; frame < length; frame++) {
    const sample = sums[frame] / channels.length;
    min = Math.min(min, sample);
    max = Math.max(max, sample);
    if (++count === samplesPerPeak) {
      pairs.push(min, max);
      min = Infinity;
      max = -Infinity;
      count = 0;
    }
  }
  bucket.min = min;
  bucket.max = max;
  bucket.count = count;
  return pairs;
}
