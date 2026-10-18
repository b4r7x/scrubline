import { table } from '../../../components/table';
import type { LoggedRequest } from '../types';

export function requestLog(requests: LoggedRequest[]): HTMLTableElement {
  return table(
    ['#', 'type', 'track', 'URL', 'bytes', 'load time (ms)'],
    requests.map((request, i) => [
      String(i + 1),
      request.type,
      request.track,
      request.url,
      String(request.bytes),
      String(request.ms),
    ]),
  );
}
