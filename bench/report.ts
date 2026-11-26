type Summary = { median: number; min: number; max: number };
type Kinds = { playlists: Summary; init: Summary; segments: Summary };
type Counts = { playlists: number; init: number; segments: number };
type Browser = {
  label: string;
  network: string;
  first: Summary;
  total: Summary;
  longTasks: Summary;
  bytes: Kinds;
  requests: Kinds;
};
type Backend = { label: string; total: Summary; bytes: Counts; requests: Counts };
type Run = {
  commit: string;
  date: string;
  browser: string;
  machine: string;
  headless: boolean;
  runs: number;
  results: (Browser & { seconds: number })[];
  thumbnails: (Browser & { frames: number })[];
  backend: (Backend & { difference: { values: number[]; max: number; mean: number } })[];
  sprites: (Backend & { frames: number[] })[];
};

const ms = ({ median, min, max }: Summary) => `${Math.round(median)} ms (${Math.round(min)}–${Math.round(max)})`;
const row = ({ label, network, first, total, longTasks, bytes, requests }: Browser, cell: string, seconds: number) => {
  const megabytes = (bytes.playlists.median + bytes.init.median + bytes.segments.median) / 1e6;
  const minutes = seconds / 60;
  return `| ${label} | ${network} | ${cell} | ${ms(first)} | ${ms(total)} | ${ms(longTasks)} | ${megabytes.toFixed(2)} MB | ${requests.playlists.median} + ${requests.init.median} + ${requests.segments.median} | ${Math.round(total.median / minutes)} ms | ${(megabytes / minutes).toFixed(2)} MB |`;
};

export function report(run: Run): string {
  const secondsOf = (label: string) => run.results.find((result) => result.label === label)!.seconds;
  const rows = run.results.map((result) => row(result, `${Math.round(result.seconds)} s`, result.seconds));
  const thumbnails = run.thumbnails.map((thumbnail) => row(thumbnail, `${thumbnail.frames}`, secondsOf(thumbnail.label)));
  const backend = run.backend.map(({ label, total, bytes, requests, difference }) => {
    const seconds = secondsOf(label);
    const megabytes = (bytes.playlists + bytes.init + bytes.segments) / 1e6;
    const minutes = seconds / 60;
    return `| ${label} | ${Math.round(seconds)} s | ${ms(total)} | ${megabytes.toFixed(2)} MB | ${requests.playlists} + ${requests.init} + ${requests.segments} | ${Math.round(total.median / minutes)} ms | ${(megabytes / minutes).toFixed(2)} MB | ${difference.values[0]} / ${difference.values[1]} | ${difference.max.toFixed(2)} | ${difference.mean.toFixed(2)} |`;
  });
  const sprites = run.sprites.map(({ label, frames, total, bytes, requests }) => {
    const megabytes = (bytes.playlists + bytes.init + bytes.segments) / 1e6;
    const minutes = secondsOf(label) / 60;
    return `| ${label} | ${frames[0]} / ${frames[1]} | ${ms(total)} | ${megabytes.toFixed(2)} MB | ${requests.playlists} + ${requests.init} + ${requests.segments} | ${Math.round(total.median / minutes)} ms | ${(megabytes / minutes).toFixed(2)} MB |`;
  });
  return `# Benchmarks

What \`peaks(url, 480)\` and \`thumbnails(url)\` cost in Chromium on the streams in [streams.json](../streams.json). \`pnpm bench\` wrote this page from \`bench/results/${run.date}-${run.commit}.json\`.

${run.browser}, ${run.machine}, ${run.headless ? 'headless' : 'headed'}. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of ${run.runs} runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## thumbnails()

A frame at the start of each segment of the cheapest video, at its own width, measured like the peaks above. Per minute is per minute of the stream's audio, from the table above.

| Stream | Network | Frames | First frame | All frames | Long tasks | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|---|---|---|
${thumbnails.join('\n')}

## ffmpeg + audiowaveform

The backend way on the same rendition \`peaks()\` decodes: ffprobe finds the first frame of the cheapest video, where \`peaks()\` starts, ffmpeg decodes the audio from there to a 16-bit WAV, and audiowaveform makes the peaks (\`-z 480 -b 16\`), on the same machine, with no cap on the download. A cell is the median of ${run.runs} runs, with the range in brackets. Downloaded is what the logs of ffprobe and ffmpeg say they opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
${backend.join('\n')}

## ffmpeg sprite

The backend way to the frames \`thumbnails()\` decodes, on the same machine, with no cap on the download: ffmpeg decodes only the keyframes of the cheapest video (\`-skip_frame nokey\`), keeps the one at each segment start, and tiles them 10 to a row into one JPEG, at their own width. \`thumbnails()\` stops at the decoded frames; the tiling and the JPEG took no measurable time on Shaka. A cell is the median of ${run.runs} runs, with the range in brackets. Downloaded is what ffmpeg's log says it opened, each file sized by its Content-Length. Per minute is per minute of the stream's audio.

| Stream | Frames (browser / ffmpeg) | All frames | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|
${sprites.join('\n')}
`;
}
