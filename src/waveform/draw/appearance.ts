import type { FullAppearance, WaveformAppearance } from '../types.ts';

export function withDefaults({
  height = 100,
  bar: { width = 1, gap = 0, radius = 0, minHeight = 0, color = 'var(--scrubline-color, currentColor)' } = {},
  align = 'center',
  normalize = false,
  gain = 1,
  progress: { color: progressColor = 'var(--scrubline-progress-color, var(--scrubline-color, currentColor))' } = {},
  playhead: { color: playheadColor = 'var(--scrubline-playhead-color, red)', width: playheadWidth = 1 } = {},
}: WaveformAppearance): FullAppearance {
  return {
    height,
    bar: { width, gap, radius, minHeight, color },
    align,
    normalize,
    gain,
    progress: { color: progressColor },
    playhead: { color: playheadColor, width: playheadWidth },
  };
}
