import { Events, type LevelDetails } from 'hls.js';
import type Hls from 'hls.js';
import { heading } from '../../components/heading';
import { table } from '../../components/table';
import { containerOf } from './utils/container';

export function attachPlaylists(hls: Hls, root: HTMLElement): void {
  const rows = new Map<string, string[]>();
  const tableEl = document.createElement('div');

  const section = document.createElement('section');
  section.append(heading('h2', 'Media playlists'), tableEl);
  root.append(section);

  function show(label: string, details: LevelDetails): void {
    rows.set(details.url, [
      label,
      String(details.fragments.length),
      String(details.targetduration),
      details.totalduration.toFixed(1),
      details.live ? 'live' : 'VOD',
      containerOf(details.fragments),
    ]);
    tableEl.replaceChildren(
      table(
        ['playlist', 'segments', 'target duration (s)', 'total duration (s)', 'type', 'container'],
        [...rows.values()],
      ),
    );
  }

  hls.on(Events.LEVEL_LOADED, (_event, data) => show(`video ${data.level}`, data.details));
  hls.on(Events.AUDIO_TRACK_LOADED, (_event, data) => show(`audio ${data.track.name}`, data.details));
}
