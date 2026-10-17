import type { ManifestParsedData, LevelLoadedData, AudioTrackLoadedData } from 'hls.js';
import { pickAudioSource } from '../src/core/audio-source';

const variantsEl = document.querySelector<HTMLDivElement>('#variants')!;
const renditionsEl = document.querySelector<HTMLDivElement>('#renditions')!;
const verdictEl = document.querySelector<HTMLParagraphElement>('#verdict')!;
const playlistsEl = document.querySelector<HTMLDivElement>('#playlists')!;

const playlistRows = new Map<string, string[]>();

function table(headers: string[], rows: string[][]): HTMLTableElement {
  const el = document.createElement('table');
  const head = el.createTHead().insertRow();
  for (const header of headers) {
    head.insertCell().textContent = header;
  }
  const body = el.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const cell of row) {
      tr.insertCell().textContent = cell;
    }
  }
  return el;
}

export function resetInspector(): void {
  playlistRows.clear();
  variantsEl.replaceChildren();
  renditionsEl.replaceChildren();
  verdictEl.textContent = '';
  playlistsEl.replaceChildren();
}

export function showManifest(data: ManifestParsedData): void {
  variantsEl.replaceChildren(
    table(
      ['#', 'resolution', 'bandwidth (bps)', 'codecs', 'audio group'],
      data.levels.map((level, i) => [
        String(i),
        `${level.width}x${level.height}`,
        String(level.bitrate),
        level.codecs,
        level.audioGroupId ?? 'none',
      ]),
    ),
  );

  renditionsEl.replaceChildren(
    data.audioTracks.length === 0
      ? 'none'
      : table(
          ['name', 'language', 'channels', 'group'],
          data.audioTracks.map((track) => [
            track.name,
            track.lang ?? '',
            track.channels ?? '',
            track.groupId,
          ]),
        ),
  );

  const source = pickAudioSource(
    data.levels.map((level) => ({ bandwidth: level.bitrate, level })),
    data.audioTracks,
  );
  if (source === null) {
    verdictEl.textContent = 'Audio source: none (no variants, no renditions)';
  } else if (source.kind === 'rendition') {
    verdictEl.textContent = `Audio source: separate rendition "${source.rendition.name}" (present, so used).`;
  } else {
    verdictEl.textContent = `Audio source: muxed, lowest-bandwidth variant (${source.variant.level.bitrate} bps). No separate rendition.`;
  }
}

function showPlaylist(label: string, details: LevelLoadedData['details']): void {
  const container = details.fragments.some((fragment) => fragment.initSegment) ? 'fMP4' : 'TS';
  playlistRows.set(details.url, [
    label,
    String(details.fragments.length),
    String(details.targetduration),
    details.totalduration.toFixed(1),
    details.live ? 'live' : 'VOD',
    container,
  ]);
  playlistsEl.replaceChildren(
    table(
      ['playlist', 'segments', 'target duration (s)', 'total duration (s)', 'type', 'container'],
      [...playlistRows.values()],
    ),
  );
}

export function showLevelPlaylist(data: LevelLoadedData): void {
  showPlaylist(`video ${data.level}`, data.details);
}

export function showAudioPlaylist(data: AudioTrackLoadedData): void {
  showPlaylist(`audio ${data.track.name}`, data.details);
}
