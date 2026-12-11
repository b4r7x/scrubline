import { expect, test } from 'vitest';
import { trim } from './trim.ts';

test('drops the frames before 0 and starts the chunk at 0', () => {
  const result = trim({
    timestamp: -0.5,
    sampleRate: 4,
    channels: [new Float32Array([1, 2, 3, 4]), new Float32Array([5, 6, 7, 8])],
  });

  expect(result?.timestamp).toBe(0);
  expect(result?.sampleRate).toBe(4);
  expect(result?.channels.map((channel) => Array.from(channel))).toEqual([
    [3, 4],
    [7, 8],
  ]);

  // In floats, frames / 48000 * 48000 comes out a hair above 7 and a hair below 27.
  for (const frames of [7, 27]) {
    expect(trim({ timestamp: -frames / 48000, sampleRate: 48000, channels: [new Float32Array(30)] })?.channels[0].length).toBe(30 - frames);
  }
});

test('keeps a chunk that starts at 0 or later as it is', () => {
  const result = trim({
    timestamp: 1,
    sampleRate: 4,
    channels: [new Float32Array([1, 2, 3, 4]), new Float32Array([5, 6, 7, 8])],
  });

  expect(result?.timestamp).toBe(1);
  expect(result?.sampleRate).toBe(4);
  expect(result?.channels.map((channel) => Array.from(channel))).toEqual([
    [1, 2, 3, 4],
    [5, 6, 7, 8],
  ]);
});

test('drops a chunk that ends at 0 or before', () => {
  const result = trim({
    timestamp: -1,
    sampleRate: 4,
    channels: [new Float32Array([1, 2, 3, 4])],
  });

  expect(result).toBeUndefined();
  expect(trim({ timestamp: -1.25, sampleRate: 4, channels: [new Float32Array([1, 2, 3, 4])] })).toBeUndefined();
});
