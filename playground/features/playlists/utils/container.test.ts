import { describe, expect, it } from 'vitest';
import { containerOf } from './container';

describe('containerOf', () => {
  it('is fMP4 when a fragment has an init segment', () => {
    expect(containerOf([{ initSegment: null }, { initSegment: {} }])).toBe('fMP4');
  });

  it('is TS when no fragment has an init segment', () => {
    expect(containerOf([{ initSegment: null }, { initSegment: null }])).toBe('TS');
  });
});
