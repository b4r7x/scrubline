export type AudioSource<V, R> =
  | { kind: 'rendition'; rendition: R }
  | { kind: 'variant'; variant: V }
  | null;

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
