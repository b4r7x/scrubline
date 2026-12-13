// The query matches only the ratio it was made at, so each change makes one for the next.
export function followDensity(signal: AbortSignal, changed: () => void): void {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
    'change',
    () => {
      changed();
      followDensity(signal, changed);
    },
    { once: true, signal },
  );
}
