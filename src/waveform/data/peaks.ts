import { decodeAudio } from '../../core/audio/decode';
import type { AudioChunk } from '../../core/audio/types';
import type { PeakBatch } from '../types';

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

// Not in the generator: Firefox and Safari run loops in an async generator several times slower.
// The channels are summed one at a time, not frame by frame, which is about twice as fast again.
function bucketPairs(channels: Float32Array[], sums: Float64Array, bucket: Bucket, samplesPerPeak: number): number[] {
  const length = channels[0].length;
  sums.fill(0, 0, length);
  for (const channel of channels) {
    for (let frame = 0; frame < length; frame++) {
      sums[frame] += channel[frame];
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
