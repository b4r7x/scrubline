import { version } from 'react';
import { version as domVersion } from 'react-dom';
import { expect, test } from 'vitest';

// The peer range starts at 18, so the React tests also run there.
test('runs the React tests on React 18 too', () => {
  expect([version, domVersion].map((v) => v.split('.')[0])).toEqual(['18', '18']);
});
