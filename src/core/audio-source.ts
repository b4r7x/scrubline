export type AudioSource<V, R> =
  | { kind: 'rendition'; rendition: R }
  | { kind: 'variant'; variant: V }
  | null;

/**
 * Where the audio comes from: the first separate audio rendition if the
 * playlist has any, otherwise the lowest-bandwidth variant (audio muxed in).
 * A bandwidth tie goes to the variant that comes first. Returns null when
 * there are neither renditions nor variants.
 */
export function pickAudioSource<V extends { bandwidth: number }, R>(
  variants: readonly V[],
  renditions: readonly R[],
): AudioSource<V, R> {
  if (renditions.length > 0) {
    return { kind: 'rendition', rendition: renditions[0] };
  }

  let lowest: V | undefined;
  for (const variant of variants) {
    if (lowest === undefined || variant.bandwidth < lowest.bandwidth) {
      lowest = variant;
    }
  }
  return lowest === undefined ? null : { kind: 'variant', variant: lowest };
}
