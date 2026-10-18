import type { Level } from 'hls.js';
import { table } from '../../../components/table';

export function variantsTable(levels: Level[]): HTMLTableElement {
  return table(
    ['#', 'resolution', 'bandwidth (bps)', 'codecs', 'audio group'],
    levels.map((level, i) => [
      String(i),
      `${level.width}x${level.height}`,
      String(level.bitrate),
      level.codecs,
      level.audioGroupId ?? 'none',
    ]),
  );
}
