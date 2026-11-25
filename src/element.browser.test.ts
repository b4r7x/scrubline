import { expect, test } from 'vitest';
import 'scrubline/element';

test('defines <scrubline-waveform> and <scrubline-thumbnails>', () => {
  expect(customElements.get('scrubline-waveform')).toBeDefined();
  expect(customElements.get('scrubline-thumbnails')).toBeDefined();
});
