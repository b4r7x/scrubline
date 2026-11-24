type Summary = { median: number; min: number; max: number };
type Kinds = { playlists: Summary; init: Summary; segments: Summary };
type Run = {
  commit: string;
  date: string;
  browser: string;
  machine: string;
  headless: boolean;
  runs: number;
  results: {
    label: string;
    network: string;
    seconds: number;
    first: Summary;
    total: Summary;
    longTasks: Summary;
    bytes: Kinds;
    requests: Kinds;
  }[];
};

const ms = ({ median, min, max }: Summary) => `${Math.round(median)} ms (${Math.round(min)}–${Math.round(max)})`;

export function report(run: Run): string {
  const rows = run.results.map(({ label, network, seconds, first, total, longTasks, bytes, requests }) => {
    const megabytes = (bytes.playlists.median + bytes.init.median + bytes.segments.median) / 1e6;
    const minutes = seconds / 60;
    return `| ${label} | ${network} | ${Math.round(seconds)} s | ${ms(first)} | ${ms(total)} | ${ms(longTasks)} | ${megabytes.toFixed(2)} MB | ${requests.playlists.median} + ${requests.init.median} + ${requests.segments.median} | ${Math.round(total.median / minutes)} ms | ${(megabytes / minutes).toFixed(2)} MB |`;
  });
  return `# Benchmarks

What \`peaks(url, 480)\` costs in Chromium on the streams in [streams.json](../streams.json). \`pnpm bench\` wrote this page from \`bench/results/${run.date}-${run.commit}.json\`.

${run.browser}, ${run.machine}, ${run.headless ? 'headless' : 'headed'}. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of ${run.runs} runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}
`;
}
