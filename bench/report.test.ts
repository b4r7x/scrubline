import { expect, test } from 'vitest';
import { report } from './report';

const line = {
  label: 'Fixture: sine, separate audio, fMP4',
  network: 'unlimited',
  seconds: 6.04,
  first: { median: 12.4, min: 11.6, max: 13.5 },
  total: { median: 26.5, min: 25.7, max: 28.3 },
  longTasks: { median: 0, min: 0, max: 0 },
  bytes: {
    playlists: { median: 839, min: 839, max: 839 },
    init: { median: 776, min: 776, max: 776 },
    segments: { median: 98072, min: 98072, max: 98072 },
  },
  requests: {
    playlists: { median: 2, min: 2, max: 2 },
    init: { median: 1, min: 1, max: 1 },
    segments: { median: 4, min: 4, max: 4 },
  },
};

const thumbnail = {
  label: 'Fixture: sine, separate audio, fMP4',
  network: 'unlimited',
  frames: 3,
  first: { median: 18.4, min: 17.1, max: 20.6 },
  total: { median: 41.2, min: 39.8, max: 44.7 },
  longTasks: { median: 0, min: 0, max: 0 },
  bytes: {
    playlists: { median: 10839, min: 10839, max: 10839 },
    init: { median: 812, min: 812, max: 812 },
    segments: { median: 152400, min: 152400, max: 152400 },
  },
  requests: {
    playlists: { median: 2, min: 2, max: 2 },
    init: { median: 1, min: 1, max: 1 },
    segments: { median: 3, min: 3, max: 3 },
  },
};

const run = {
  commit: '1a067d6',
  date: '2026-11-24',
  browser: 'Chromium 156.0.8078.4',
  machine: 'Apple M4, darwin',
  headless: true,
  runs: 5,
  results: [{ ...line, label: 'Mux BBB (muxed audio, TS)', seconds: 634.19 }, line, { ...line, network: '20 Mbps' }],
  thumbnails: [
    thumbnail,
    { ...thumbnail, network: '20 Mbps', first: { median: 34.6, min: 32.2, max: 37.9 }, total: { median: 82.5, min: 80.1, max: 86.4 }, longTasks: { median: 63.2, min: 51.4, max: 70.8 } },
  ],
  backend: [
    {
      label: 'Fixture: sine, separate audio, fMP4',
      total: { median: 38.2, min: 33.1, max: 45.9 },
      bytes: { playlists: 241, init: 776, segments: 98072 },
      requests: { playlists: 1, init: 1, segments: 4 },
      difference: { values: [1208, 1206], max: 1.2783203125, mean: 0.5098442 },
    },
  ],
  sprites: [
    {
      label: 'Fixture: sine, separate audio, fMP4',
      frames: [3, 4],
      total: { median: 52.4, min: 48.1, max: 59.6 },
      bytes: { playlists: 216, init: 845, segments: 152400 },
      requests: { playlists: 1, init: 1, segments: 3 },
    },
  ],
};

test('makes a row of each stream and network', () => {
  expect(report(run)).toContain(
    '| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 12 ms (12–14) | 27 ms (26–28) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 263 ms | 0.99 MB |\n' +
      '| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 12 ms (12–14) | 27 ms (26–28) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 263 ms | 0.99 MB |',
  );
});

test('makes a row of each stream and network for thumbnails()', () => {
  const page = report(run);
  expect(page).toContain('What `peaks(url, 480)` and `thumbnails(url)` cost in Chromium');
  expect(page).toContain(
    '## thumbnails()\n\n' +
      "A frame at the start of each segment of the cheapest video, at its own width, measured like the peaks above. Per minute is per minute of the stream's audio, from the table above.\n\n" +
      '| Stream | Network | Frames | First frame | All frames | Long tasks | Downloaded | Requests | All frames per minute | Downloaded per minute |\n' +
      '|---|---|---|---|---|---|---|---|---|---|\n' +
      '| Fixture: sine, separate audio, fMP4 | unlimited | 3 | 18 ms (17–21) | 41 ms (40–45) | 0 ms (0–0) | 0.16 MB | 2 + 1 + 3 | 409 ms | 1.63 MB |\n' +
      '| Fixture: sine, separate audio, fMP4 | 20 Mbps | 3 | 35 ms (32–38) | 83 ms (80–86) | 63 ms (51–71) | 0.16 MB | 2 + 1 + 3 | 820 ms | 1.63 MB |\n\n' +
      '## ffmpeg + audiowaveform',
  );
});

test('makes a row of each stream for ffmpeg + audiowaveform', () => {
  expect(report(run)).toContain(
    '| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |\n' +
      '|---|---|---|---|---|---|---|---|---|---|\n' +
      '| Fixture: sine, separate audio, fMP4 | 6 s | 38 ms (33–46) | 0.10 MB | 1 + 1 + 4 | 379 ms | 0.98 MB | 1208 / 1206 | 1.28 | 0.51 |',
  );
});

test('makes a row of each stream for the ffmpeg sprite', () => {
  expect(report(run)).toContain(
    '| Fixture: sine, separate audio, fMP4 | 6 s | 38 ms (33–46) | 0.10 MB | 1 + 1 + 4 | 379 ms | 0.98 MB | 1208 / 1206 | 1.28 | 0.51 |\n\n' +
      '## ffmpeg sprite\n\n' +
      "The backend way to the frames `thumbnails()` decodes, on the same machine, with no cap on the download: ffmpeg decodes only the keyframes of the cheapest video (`-skip_frame nokey`), keeps the one at each segment start, and tiles them 10 to a row into one JPEG, at their own width. `thumbnails()` stops at the decoded frames; the tiling and the JPEG took no measurable time on Shaka. A cell is the median of 5 runs, with the range in brackets. Downloaded is what ffmpeg's log says it opened, each file sized by its Content-Length. Per minute is per minute of the stream's audio.\n\n" +
      '| Stream | Frames (browser / ffmpeg) | All frames | Downloaded | Requests | All frames per minute | Downloaded per minute |\n' +
      '|---|---|---|---|---|---|---|\n' +
      '| Fixture: sine, separate audio, fMP4 | 3 / 4 | 52 ms (48–60) | 0.15 MB | 1 + 1 + 3 | 521 ms | 1.52 MB |\n',
  );
});

test('says what ran it', () => {
  const page = report(run);
  expect(page).toContain('bench/results/2026-11-24-1a067d6.json');
  expect(page).toContain('Chromium 156.0.8078.4, Apple M4, darwin, headless.');
  expect(page).toContain('median of 5 runs');
});
