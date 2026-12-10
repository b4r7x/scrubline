import { peaks } from 'scrubline';

export function attachPeaks(url: string, root: HTMLElement): () => void {
  const el = document.createElement('p');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Time peaks()';
  el.append(button, ' on the page, once the waveform is drawn: two decodes at once slow each other down');
  root.append(el);
  let stopped = false;

  button.addEventListener('click', async () => {
    button.disabled = true;
    const started = performance.now();
    let first = 0;
    let pairs = 0;
    let min = Infinity;
    let max = -Infinity;
    try {
      // 480 samples per peak, as the waveform asks for.
      for await (const { data } of peaks(url, 480)) {
        if (stopped) {
          return;
        }
        first ||= performance.now() - started;
        pairs += data.length / 2;
        for (const value of data) {
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
      const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
      el.textContent = `peaks(): first batch after ${seconds(first)}, ${pairs} pairs after ${seconds(performance.now() - started)}, from ${min.toFixed(3)} to ${max.toFixed(3)}`;
    } catch (error) {
      el.textContent = `peaks(): ${(error as Error).message}`;
    }
  });
  // Leaving the loop ends the decode.
  return () => {
    stopped = true;
  };
}
