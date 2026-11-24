// How far the browser's peaks are from audiowaveform's 16-bit ones, in 16-bit steps, over the values both have.
export function difference(browser: number[], backend: number[]): { values: [number, number]; max: number; mean: number } {
  const steps = backend.slice(0, browser.length).map((value, i) => Math.abs(browser[i] * 32768 - value));
  return {
    values: [browser.length, backend.length],
    max: steps.reduce((max, step) => Math.max(max, step), 0),
    mean: steps.reduce((sum, step) => sum + step, 0) / steps.length,
  };
}
