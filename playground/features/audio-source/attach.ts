import { Events } from 'hls.js';
import type Hls from 'hls.js';
import { pickAudioSource } from '../../../src/core/audio/source';

export function attachAudioSource(hls: Hls, root: HTMLElement): void {
  const el = document.createElement('p');
  root.append(el);

  hls.on(Events.MANIFEST_PARSED, (_event, data) => {
    const source = pickAudioSource(
      data.levels.map((level) => ({ bandwidth: level.bitrate, level })),
      data.audioTracks,
    );
    if (source === null) {
      el.textContent = 'Audio source: none';
    } else if (source.kind === 'rendition') {
      el.textContent = `Audio source: separate rendition "${source.rendition.name}"`;
    } else {
      el.textContent = `Audio source: muxed, lowest-bandwidth variant (${source.variant.bandwidth} bps)`;
    }
  });
}
