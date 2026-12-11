import { expect, test } from 'vitest';
import 'scrubline/element';

test('defines <scrubline-waveform> and <scrubline-thumbnails>', () => {
  expect(customElements.get('scrubline-waveform')).toBeDefined();
  expect(customElements.get('scrubline-thumbnails')).toBeDefined();
});

test('loads no Mediabunny until an element decodes', () => {
  expect(performance.getEntriesByType('resource').filter((entry) => entry.name.includes('mediabunny'))).toEqual([]);
});
