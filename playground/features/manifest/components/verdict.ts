import type { Level, MediaPlaylist } from 'hls.js';
import { pickAudioSource } from '../../../../src/core/audio/source';

export function verdict(levels: Level[], tracks: MediaPlaylist[]): HTMLParagraphElement {
  const el = document.createElement('p');
  const source = pickAudioSource(
    levels.map((level) => ({ bandwidth: level.bitrate, level })),
    tracks,
  );
  if (source === null) {
    el.textContent = 'Audio source: none (no variants, no renditions)';
  } else if (source.kind === 'rendition') {
    el.textContent = `Audio source: separate rendition "${source.rendition.name}" (present, so used).`;
  } else {
    el.textContent = `Audio source: muxed, lowest-bandwidth variant (${source.variant.level.bitrate} bps). No separate rendition.`;
  }
  return el;
}
