import { Events } from 'hls.js';
import type Hls from 'hls.js';
import { heading } from '../../components/heading';
import { variantsTable } from './components/variants';
import { renditionsTable } from './components/renditions';
import { verdict } from './components/verdict';

export function attachManifest(hls: Hls, root: HTMLElement): void {
  const variants = document.createElement('div');
  const renditions = document.createElement('div');
  const verdictEl = document.createElement('div');

  const section = document.createElement('section');
  section.append(
    heading('h2', 'Manifest'),
    heading('h3', 'Variants'),
    variants,
    heading('h3', 'Audio renditions'),
    renditions,
    verdictEl,
  );
  root.append(section);

  hls.on(Events.MANIFEST_PARSED, (_event, data) => {
    variants.replaceChildren(variantsTable(data.levels));
    renditions.replaceChildren(renditionsTable(data.audioTracks));
    verdictEl.replaceChildren(verdict(data.levels, data.audioTracks));
  });
}
