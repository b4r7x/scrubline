import type { WaveformAppearance } from '../types.ts';

export const styled: WaveformAppearance = {
  height: 60,
  bar: { width: 3, gap: 1, radius: 1.5, color: { direction: 'horizontal', stops: [[0, '#999'], [1, '#333']] } },
  progress: { color: { direction: 'vertical', stops: [[0, '#f70'], [1, '#e42']] } },
  align: 'bottom',
  normalize: true,
  playhead: { color: 'blue', width: 2 },
};
