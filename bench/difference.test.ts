import { expect, test } from 'vitest';
import { difference } from './difference';

test('finds no difference between the same peaks', () => {
  expect(difference([0.5, -0.25], [16384, -8192])).toEqual({ values: [2, 2], max: 0, mean: 0 });
  expect(difference(Array(720_000).fill(0), Array(720_000).fill(0))).toEqual({ values: [720_000, 720_000], max: 0, mean: 0 });
});

test('measures the difference in 16-bit steps', () => {
  expect(difference([0.5, -0.25, 0.5 / 32768], [16385, -8195, 0])).toEqual({ values: [3, 3], max: 3, mean: 1.5 });
});

test('compares only the values both sides have', () => {
  expect(difference([0.5], [16387, 9999])).toEqual({ values: [1, 2], max: 3, mean: 3 });
  expect(difference([0.5, 0], [16387])).toEqual({ values: [2, 1], max: 3, mean: 3 });
});
