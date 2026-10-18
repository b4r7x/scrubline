import { table } from '../../../components/table';
import type { Total } from '../utils/totals';

export function totalsTable(totals: Total[]): HTMLTableElement {
  return table(
    ['type', 'requests', 'bytes'],
    totals.map((total) => [total.type, String(total.requests), String(total.bytes)]),
  );
}
