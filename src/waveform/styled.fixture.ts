import type { WaveformAppearance } from './types';

export const styled: WaveformAppearance = {
  height: 60,
  color: { direction: 'horizontal', stops: [[0, '#999'], [1, '#333']] },
  progressColor: { direction: 'vertical', stops: [[0, '#f70'], [1, '#e42']] },
  bar: { width: 3, gap: 1, radius: 1.5 },
  align: 'bottom',
  normalize: true,
  playhead: { color: 'blue', width: 2 },
};
