import { expect, test } from 'vitest';
import { withDefaults } from './appearance.ts';

const defaults = {
  height: 100,
  bar: { width: 1, gap: 0, radius: 0, minHeight: 0, color: 'var(--scrubline-color, currentColor)' },
  align: 'center',
  normalize: false,
  gain: 1,
  progress: { color: 'var(--scrubline-progress-color, var(--scrubline-color, currentColor))' },
  playhead: { color: 'var(--scrubline-playhead-color, red)', width: 1 },
};

test('fills every option left out with its documented default', () => {
  expect(withDefaults({})).toEqual(defaults);
});

test('keeps the options given, 0 included, and fills the rest of their group', () => {
  expect(withDefaults({ bar: { width: 3 }, playhead: { width: 0 } })).toEqual({
    ...defaults,
    bar: { ...defaults.bar, width: 3 },
    playhead: { ...defaults.playhead, width: 0 },
  });
});
