import { thumbnails } from '../src/index';

const url = new URLSearchParams(location.search).get('url')!;
const tasks: PerformanceEntry[] = [];
const observer = new PerformanceObserver((list) => tasks.push(...list.getEntries()));
observer.observe({ type: 'longtask' });
const started = performance.now();
let first = 0;
let frames = 0;
for await (const { image } of thumbnails(url)) {
  first ||= performance.now() - started;
  frames += 1;
  image.close();
}
const total = performance.now() - started;
// A task's entry is queued when it ends, so the last one is there a task later.
await new Promise((resolve) => setTimeout(resolve));
tasks.push(...observer.takeRecords());
// The task that ran the modules started before thumbnails() did.
const longTasks = tasks.filter((task) => task.startTime >= started).reduce((sum, task) => sum + task.duration, 0);
window.result = { first, total, longTasks, frames };
