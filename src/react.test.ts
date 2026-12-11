import { expect, expectTypeOf, test } from 'vitest';
import { Thumbnails, Waveform, type ThumbnailsProps, type WaveformProps } from 'scrubline/react';

test('exports Waveform and Thumbnails with their props types', () => {
  expect(Waveform).toBeTypeOf('function');
  expect(Thumbnails).toBeTypeOf('function');
  expectTypeOf(Waveform).parameter(0).toEqualTypeOf<WaveformProps>();
  expectTypeOf(Thumbnails).parameter(0).toEqualTypeOf<ThumbnailsProps>();
});
