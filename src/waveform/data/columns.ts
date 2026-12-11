/**
 * Reduces min/max pairs to `width` columns over `duration` seconds, each with the lowest min and the
 * highest max under it, and leaves out the columns past the last pair. Every column takes at least
 * one pair, so none is empty.
 */
export function columns(pairs: number[], secondsPerPeak: number, duration: number, width: number): number[] {
  const count = pairs.length / 2;
  const result: number[] = [];
  for (let x = 0; x < width; x++) {
    const first = Math.floor((x * duration) / width / secondsPerPeak);
    if (first >= count) {
      break;
    }
    const end = Math.min(count, Math.max(first + 1, Math.floor(((x + 1) * duration) / width / secondsPerPeak)));
    let min = Infinity;
    let max = -Infinity;
    for (let i = first; i < end; i++) {
      min = Math.min(min, pairs[2 * i]);
      max = Math.max(max, pairs[2 * i + 1]);
    }
    result.push(min, max);
  }
  return result;
}
