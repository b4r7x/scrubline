import { expect, test } from 'vitest';
import { columns } from './columns.ts';

test('takes the lowest min and highest max of the pairs under each column', () => {
  const pairs = [-0.1, 0.1, -0.5, 0.2, -0.3, 0.6, -0.2, 0.4];

  expect(columns(pairs, 1, 4, 2)).toEqual([-0.5, 0.2, -0.3, 0.6]);
});

test('repeats a pair across columns when there are fewer pairs than columns', () => {
  const pairs = [-0.1, 0.1, -0.5, 0.2];

  expect(columns(pairs, 1, 2, 4)).toEqual([-0.1, 0.1, -0.1, 0.1, -0.5, 0.2, -0.5, 0.2]);
});

test('leaves the columns past the decoded pairs out', () => {
  const pairs = [-0.1, 0.1];

  expect(columns(pairs, 1, 4, 4)).toEqual([-0.1, 0.1]);
});
