// The thumbnails' times: the segment starts, or one every `interval` seconds before `duration`.
export function times(starts: number[], duration: number, interval?: number): number[] {
  // `- 1e-9`: in floats 2.1 / 0.7 is 3.0000000000000004, and its ceil would add a frame at the very end
  return interval === undefined ? starts : Array.from({ length: Math.ceil(duration / interval - 1e-9) }, (_, i) => i * interval);
}
