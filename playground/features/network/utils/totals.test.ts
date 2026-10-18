import { describe, expect, it } from 'vitest';
import type { LoggedRequest } from '../types';
import { totals } from './totals';

const request = (type: LoggedRequest['type'], bytes: number): LoggedRequest => ({
  type,
  track: 'main',
  url: 'a/b.ts',
  bytes,
  ms: 1,
});

describe('totals', () => {
  it('counts requests and sums bytes per type, then overall', () => {
    const requests = [request('manifest', 10), request('fragment', 100), request('fragment', 50)];

    expect(totals(requests)).toEqual([
      { type: 'manifest', requests: 1, bytes: 10 },
      { type: 'level playlist', requests: 0, bytes: 0 },
      { type: 'audio playlist', requests: 0, bytes: 0 },
      { type: 'init', requests: 0, bytes: 0 },
      { type: 'fragment', requests: 2, bytes: 150 },
      { type: 'all', requests: 3, bytes: 160 },
    ]);
  });
});
