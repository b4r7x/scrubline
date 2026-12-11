import { expect, test } from 'vitest';
import { times } from './times.ts';

test('takes the segment starts when there is no interval', () => {
  expect(times([0, 4, 8], 10)).toEqual([0, 4, 8]);
});

test('takes one every interval, below the end', () => {
  expect(times([0, 4, 8], 12, 5)).toEqual([0, 5, 10]);
});

test('takes no frame at the very end', () => {
  expect(times([0], 10, 5)).toEqual([0, 5]);
  expect(times([0], 2.1, 0.7)).toEqual([0, 0.7, 1.4]);
});
