import type { FullAppearance } from '../types';

export type Bar = { x: number; y: number; height: number };

// One bar per min/max column, in canvas pixels.
export function bars(columns: number[], { height, bar, align, normalize, gain }: FullAppearance): Bar[] {
  let peak = 0;
  for (const value of columns) {
    peak = Math.max(peak, Math.abs(value));
  }
  const scale = normalize && peak > 0 ? gain / peak : gain;
  const result: Bar[] = [];
  for (let i = 0; i < columns.length / 2; i++) {
    const min = columns[2 * i] * scale;
    const max = columns[2 * i + 1] * scale;
    const size = align === 'center' ? ((max - min) * height) / 2 : Math.max(-min, max) * height;
    const drawn = Math.max(size, bar.minHeight);
    const y =
      align === 'center' ? ((1 - max) * height) / 2 - (drawn - size) / 2 : align === 'top' ? 0 : height - drawn;
    result.push({ x: i * (bar.width + bar.gap), y, height: drawn });
  }
  return result;
}
