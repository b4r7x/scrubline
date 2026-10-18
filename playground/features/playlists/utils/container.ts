export function containerOf(fragments: readonly { initSegment: object | null }[]): 'fMP4' | 'TS' {
  return fragments.some((fragment) => fragment.initSegment) ? 'fMP4' : 'TS';
}
