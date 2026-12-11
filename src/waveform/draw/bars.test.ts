import { expect, test } from 'vitest';
import { bars } from './bars.ts';
import type { FullAppearance } from '../types.ts';

const appearance: FullAppearance = {
  height: 100,
  bar: { width: 3, gap: 1, radius: 0, minHeight: 0, color: 'black' },
  align: 'center',
  normalize: false,
  gain: 1,
  progress: { color: 'black' },
  playhead: { color: 'red', width: 1 },
};

test('draws the max above the middle and the min below it, one bar per column', () => {
  expect(bars([-0.25, 0.5, -0.5, 0.25], appearance)).toEqual([
    { x: 0, y: 25, height: 37.5 },
    { x: 4, y: 37.5, height: 37.5 },
  ]);
});

test('draws the larger of min and max from the top or the bottom edge', () => {
  const columns = [-0.25, 0.5, -0.75, 0.5];

  expect(bars(columns, { ...appearance, align: 'top' })).toEqual([
    { x: 0, y: 0, height: 50 },
    { x: 4, y: 0, height: 75 },
  ]);
  expect(bars(columns, { ...appearance, align: 'bottom' })).toEqual([
    { x: 0, y: 50, height: 50 },
    { x: 4, y: 25, height: 75 },
  ]);
});

test('gives silence a bar of minHeight, centered in the middle or on the edge', () => {
  const bar = { ...appearance.bar, minHeight: 2 };

  expect(bars([0, 0], { ...appearance, bar })).toEqual([{ x: 0, y: 49, height: 2 }]);
  expect(bars([0, 0], { ...appearance, bar, align: 'bottom' })).toEqual([{ x: 0, y: 98, height: 2 }]);
});

test('scales the loudest column to the full height when normalized, then applies the gain', () => {
  const columns = [-0.125, 0.125, -0.25, 0.25];

  expect(bars(columns, { ...appearance, normalize: true })).toEqual([
    { x: 0, y: 25, height: 50 },
    { x: 4, y: 0, height: 100 },
  ]);
  expect(bars(columns, { ...appearance, normalize: true, gain: 0.5 })).toEqual([
    { x: 0, y: 37.5, height: 25 },
    { x: 4, y: 25, height: 50 },
  ]);
  expect(bars(columns, { ...appearance, gain: 2 })).toEqual([
    { x: 0, y: 37.5, height: 25 },
    { x: 4, y: 25, height: 50 },
  ]);
});

test('keeps silence flat when normalized', () => {
  expect(bars([0, 0], { ...appearance, normalize: true })).toEqual([{ x: 0, y: 50, height: 0 }]);
});
