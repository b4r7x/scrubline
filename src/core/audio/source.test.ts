import { describe, expect, it } from 'vitest';
import { pickAudioSource } from './source';

describe('pickAudioSource', () => {
  it('picks the first separate audio rendition over any variant', () => {
    const variants = [{ bandwidth: 100 }, { bandwidth: 900 }];

    expect(pickAudioSource(variants, ['eng', 'fra'])).toEqual({
      kind: 'rendition',
      rendition: 'eng',
    });
  });

  it('picks the lowest-bandwidth variant when there is no rendition', () => {
    const variants = [{ bandwidth: 900 }, { bandwidth: 100 }, { bandwidth: 500 }];

    expect(pickAudioSource(variants, [])).toEqual({
      kind: 'variant',
      variant: { bandwidth: 100 },
    });
  });

  it('returns null when there are no variants and no renditions', () => {
    expect(pickAudioSource([], [])).toBeNull();
  });
});
