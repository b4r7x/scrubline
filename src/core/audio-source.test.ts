import { describe, expect, it } from 'vitest';
import { pickAudioSource } from './audio-source';

describe('pickAudioSource', () => {
  it('picks the separate audio rendition over any variant', () => {
    const variants = [{ bandwidth: 100 }, { bandwidth: 900 }];
    const renditions = ['eng-128k'];

    expect(pickAudioSource(variants, renditions)).toEqual({
      kind: 'rendition',
      rendition: 'eng-128k',
    });
  });

  it('picks the first rendition when there are several', () => {
    expect(pickAudioSource([], ['eng', 'fra'])).toEqual({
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

  it('picks the first variant on a bandwidth tie', () => {
    const variants = [
      { bandwidth: 100, id: 'a' },
      { bandwidth: 100, id: 'b' },
    ];

    expect(pickAudioSource(variants, [])).toEqual({
      kind: 'variant',
      variant: { bandwidth: 100, id: 'a' },
    });
  });

  it('returns null when there are no variants and no renditions', () => {
    expect(pickAudioSource([], [])).toBeNull();
  });
});
