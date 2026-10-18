import { audioInfo } from 'scrubline';

export function attachAudio(url: string, root: HTMLElement): void {
  const el = document.createElement('p');
  el.textContent = 'Audio: reading…';
  root.append(el);

  audioInfo(url)
    .then(({ duration, sampleRate, channels }) => {
      el.textContent = `Audio: ${duration.toFixed(2)} s, ${sampleRate} Hz, ${channels} ch`;
    })
    .catch((error: Error) => {
      el.textContent = `Audio: ${error.message}`;
    });
}
