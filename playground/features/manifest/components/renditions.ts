import type { MediaPlaylist } from 'hls.js';
import { table } from '../../../components/table';

export function renditionsTable(tracks: MediaPlaylist[]): HTMLTableElement | string {
  if (tracks.length === 0) {
    return 'none';
  }
  return table(
    ['name', 'language', 'channels', 'group'],
    tracks.map((track) => [track.name, track.lang ?? '', track.channels ?? '', track.groupId]),
  );
}
