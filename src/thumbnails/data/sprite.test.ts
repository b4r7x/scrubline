import { expect, test } from 'vitest';
import { sprite } from './sprite.ts';

test('lays the frames out row by row, the last row short', () => {
  expect(sprite(5, 160, 90, 2)).toEqual({
    width: 320,
    height: 270,
    tiles: [
      { x: 0, y: 0, width: 160, height: 90 },
      { x: 160, y: 0, width: 160, height: 90 },
      { x: 0, y: 90, width: 160, height: 90 },
      { x: 160, y: 90, width: 160, height: 90 },
      { x: 0, y: 180, width: 160, height: 90 },
    ],
  });
});

test('makes the sheet as wide as its frames when they fill less than a row', () => {
  const sheet = sprite(3, 160, 90, 10);

  expect(sheet.width).toBe(480);
  expect(sheet.height).toBe(90);
});

test('gives an empty sheet for no frames', () => {
  expect(sprite(0, 160, 90, 10)).toEqual({ width: 0, height: 0, tiles: [] });
});
