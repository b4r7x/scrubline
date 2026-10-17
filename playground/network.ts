import type { Fragment, LoaderStats } from 'hls.js';
import { table } from './table';

interface Entry {
  type: string;
  track: string;
  url: string;
  bytes: number;
  ms: number;
}

const TYPES = ['manifest', 'level playlist', 'audio playlist', 'init', 'fragment'];

const logEl = document.querySelector<HTMLDivElement>('#log')!;
const totalsEl = document.querySelector<HTMLDivElement>('#totals')!;

const entries: Entry[] = [];
const loggedInits = new Set<Fragment>();

function shorten(url: string): string {
  return new URL(url).pathname.split('/').slice(-2).join('/');
}

function render(): void {
  logEl.replaceChildren(
    table(
      ['#', 'type', 'track', 'URL', 'bytes', 'load time (ms)'],
      entries.map((entry, i) => [
        String(i + 1),
        entry.type,
        entry.track,
        entry.url,
        String(entry.bytes),
        String(entry.ms),
      ]),
    ),
  );

  const totals = TYPES.map((type) => {
    const ofType = entries.filter((entry) => entry.type === type);
    return [type, String(ofType.length), String(sum(ofType))];
  });
  totals.push(['all', String(entries.length), String(sum(entries))]);
  totalsEl.replaceChildren(table(['type', 'requests', 'bytes'], totals));
}

function sum(list: Entry[]): number {
  return list.reduce((total, entry) => total + entry.bytes, 0);
}

export function logRequest(type: string, track: string, url: string, stats: LoaderStats): void {
  entries.push({
    type,
    track,
    url: shorten(url),
    bytes: stats.loaded,
    ms: Math.round(stats.loading.end - stats.loading.start),
  });
  render();
}

export function resetNetwork(): void {
  entries.length = 0;
  loggedInits.clear();
  render();
}

// hls.js does not fire FRAG_LOADED for init segments, so they are logged here,
// before the first media segment that uses them.
export function logFragment(frag: Fragment): void {
  const init = frag.initSegment;
  if (init && !loggedInits.has(init)) {
    loggedInits.add(init);
    logRequest('init', init.type, init.url, init.stats);
  }
  logRequest('fragment', frag.type, frag.url, frag.stats);
}
