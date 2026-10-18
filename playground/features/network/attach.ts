import { Events, type Fragment, type LoaderStats } from 'hls.js';
import type Hls from 'hls.js';
import { heading } from '../../components/heading';
import { requestLog } from './components/log';
import { totalsTable } from './components/totals';
import type { LoggedRequest, RequestType } from './types';
import { totals } from './utils/totals';

export function attachNetwork(hls: Hls, root: HTMLElement): void {
  const requests: LoggedRequest[] = [];
  const loggedInits = new Set<Fragment>();
  const totalsEl = document.createElement('div');
  const logEl = document.createElement('div');

  const section = document.createElement('section');
  section.append(
    heading('h2', 'Network log'),
    heading('h3', 'Totals'),
    totalsEl,
    heading('h3', 'Requests'),
    logEl,
  );
  root.append(section);

  function render(): void {
    totalsEl.replaceChildren(totalsTable(totals(requests)));
    logEl.replaceChildren(requestLog(requests));
  }

  function log(type: RequestType, track: string, url: string, stats: LoaderStats): void {
    requests.push({
      type,
      track,
      url: shorten(url),
      bytes: stats.loaded,
      ms: Math.round(stats.loading.end - stats.loading.start),
    });
    render();
  }

  hls.on(Events.MANIFEST_LOADED, (_event, data) => log('manifest', '-', data.url, data.stats));
  hls.on(Events.LEVEL_LOADED, (_event, data) => log('level playlist', 'main', data.details.url, data.stats));
  hls.on(Events.AUDIO_TRACK_LOADED, (_event, data) => log('audio playlist', 'audio', data.details.url, data.stats));

  // hls.js does not fire FRAG_LOADED for init segments, so they are logged here,
  // before the first media segment that uses them.
  hls.on(Events.FRAG_LOADED, (_event, { frag }) => {
    const init = frag.initSegment;
    if (init && !loggedInits.has(init)) {
      loggedInits.add(init);
      log('init', init.type, init.url, init.stats);
    }
    log('fragment', frag.type, frag.url, frag.stats);
  });

  render();
}

function shorten(url: string): string {
  return new URL(url).pathname.split('/').slice(-2).join('/');
}
