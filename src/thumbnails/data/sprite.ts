import type { Sprite } from '../types.ts';

/** Lays `count` frames of `width` × `height` out on a sheet, `columns` to a row, left to right and then down. */
export function sprite(count: number, width: number, height: number, columns: number): Sprite {
  return {
    width: Math.min(count, columns) * width,
    height: Math.ceil(count / columns) * height,
    tiles: Array.from({ length: count }, (_, i) => ({
      x: (i % columns) * width,
      y: Math.floor(i / columns) * height,
      width,
      height,
    })),
  };
}
