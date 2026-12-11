import { expect, test } from 'vitest';
import type { AudioChunk } from '../../core/audio/types.ts';
import { computePeaks } from './peaks.ts';

function chunk(...channels: number[][]): AudioChunk {
  return { timestamp: 0, sampleRate: 48000, channels: channels.map((values) => Float32Array.from(values)) };
}

async function allPeaks(chunks: AudioChunk[], samplesPerPeak: number): Promise<number[]> {
  const peaks: number[] = [];
  for await (const batch of computePeaks(chunks, samplesPerPeak)) {
    peaks.push(...batch.data);
  }
  return peaks;
}

test('gives the min and max of every bucket, the last one even when short', async () => {
  const peaks = await allPeaks([chunk([0.25, -0.5, 0.75, 0.5, -1])], 2);

  expect(peaks).toEqual([-0.5, 0.25, 0.5, 0.75, -1, -1]);
});

test('gives the same buckets however the decoder splits the audio into chunks', async () => {
  const whole = await allPeaks([chunk([0.25, -0.5, 0.75, 0.5, -1, 0])], 4);
  const split = await allPeaks([chunk([0.25]), chunk([-0.5, 0.75, 0.5, -1]), chunk([0])], 4);

  expect(split).toEqual(whole);
});

test('averages the channels into one, like audiowaveform', async () => {
  const peaks = await allPeaks([chunk([0.5, -0.5], [0.25, 0.25])], 1);

  expect(peaks).toEqual([0.375, 0.375, -0.125, -0.125]);
});

test('clips each channel to -1 and 1 before averaging them, like audiowaveform from 16-bit audio', async () => {
  const peaks = await allPeaks([chunk([1.5, -1.5], [0.5, -0.5])], 1);

  expect(peaks).toEqual([0.75, 0.75, -0.75, -0.75]);
});

test('yields the pairs of each chunk as it comes, with the sample rate to place them in time', async () => {
  const batches = [];
  const chunks = [chunk([0.25, -0.5]), chunk([0.75, 0.5])].map((c) => ({ ...c, sampleRate: 44100 }));
  for await (const batch of computePeaks(chunks, 2)) {
    batches.push(batch);
  }

  expect(batches).toEqual([
    { sampleRate: 44100, data: [-0.5, 0.25] },
    { sampleRate: 44100, data: [0.5, 0.75] },
  ]);
});
