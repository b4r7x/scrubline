import { Events } from 'hls.js';
import type Hls from 'hls.js';

export function attachError(hls: Hls, root: HTMLElement): void {
  const error = document.createElement('p');
  root.append(error);

  hls.on(Events.ERROR, (_event, data) => {
    error.textContent = `${data.type} / ${data.details} (fatal: ${data.fatal})`;
  });
}
