import { peaks } from '../src/index';

declare global {
  interface Window {
    result?: { first: number; total: number };
  }
}

const url = new URLSearchParams(location.search).get('url')!;
const started = performance.now();
let first = 0;
for await (const batch of peaks(url, 480)) {
  first ||= performance.now() - started;
}
window.result = { first, total: performance.now() - started };
