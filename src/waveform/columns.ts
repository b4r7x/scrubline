// Spreads min/max pairs over `width` columns covering `duration` seconds and gives each column the
// lowest min and highest max of the pairs under it: [min0, max0, min1, max1, …]. A column takes at
// least one pair, so fewer pairs than columns leave no gaps. Columns past the last pair are left out.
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
