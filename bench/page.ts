import { peaks } from '../src/index';

declare global {
  interface Window {
    result?: { first: number; total: number; longTasks: number; seconds: number; data: number[] };
  }
}

const url = new URLSearchParams(location.search).get('url')!;
const tasks: PerformanceEntry[] = [];
const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries()));
observer.observe({ type: 'longtask' });
const started = performance.now();
let first = 0;
let seconds = 0;
const batches: number[][] = [];
for await (const { data, sampleRate } of peaks(url, 480)) {
  first ||= performance.now() - started;
  seconds += ((data.length / 2) * 480) / sampleRate;
  batches.push(data);
}
const total = performance.now() - started;
// A task's entry is queued when it ends, so the last one is there a task later.
await new Promise((resolve) => setTimeout(resolve));
tasks.push(...observer.takeRecords());
// The task that ran the modules started before peaks() did.
const longTasks = tasks.filter((task) => task.startTime >= started).reduce((sum, task) => sum + task.duration, 0);
window.result = { first, total, longTasks, seconds, data: batches.flat() };
