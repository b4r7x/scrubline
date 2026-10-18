import { expect, test } from 'vitest';
import type { AudioChunk } from '../core/audio/types';
import { computePeaks } from './peaks';

function chunk(...channels: number[][]): AudioChunk {
  return { timestamp: 0, sampleRate: 48000, channels: channels.map((values) => Float32Array.from(values)) };
}

function chunkAt(sampleRate: number, values: number[]): AudioChunk {
  return { ...chunk(values), sampleRate };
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

test('tells the sample rate with every batch, so a pair can be placed in time', async () => {
  const sampleRates: number[] = [];
  for await (const batch of computePeaks([chunkAt(44100, [0.25, -0.5, 0.75])], 2)) {
    sampleRates.push(batch.sampleRate);
  }

  expect(sampleRates).toEqual([44100, 44100]);
});
