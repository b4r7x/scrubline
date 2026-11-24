import { expect, test } from 'vitest';
import { summary } from './stats';

test('gives the middle of an odd count and the range', () => {
  expect(summary([3, 1, 2])).toEqual({ median: 2, min: 1, max: 3 });
});

test('averages the two middles of an even count', () => {
  expect(summary([4, 1, 3, 2])).toEqual({ median: 2.5, min: 1, max: 4 });
});
