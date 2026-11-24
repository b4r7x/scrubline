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

const run = {
  commit: '1a067d6',
  date: '2026-11-24',
  browser: 'Chromium 156.0.8078.4',
  machine: 'Apple M4, darwin',
  headless: true,
  runs: 5,
  results: [{ ...line, label: 'Mux BBB (muxed audio, TS)', seconds: 634.19 }, line, { ...line, network: '20 Mbps' }],
  backend: [
    {
      label: 'Fixture: sine, separate audio, fMP4',
      total: { median: 38.2, min: 33.1, max: 45.9 },
      bytes: { playlists: 241, init: 776, segments: 98072 },
      requests: { playlists: 1, init: 1, segments: 4 },
      difference: { values: [1208, 1206], max: 1.2783203125, mean: 0.5098442 },
    },
  ],
};

test('makes a row of each stream and network', () => {
  expect(report(run)).toContain(
    '| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 12 ms (12–14) | 27 ms (26–28) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 263 ms | 0.99 MB |\n' +
      '| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 12 ms (12–14) | 27 ms (26–28) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 263 ms | 0.99 MB |',
  );
});

test('makes a row of each stream for ffmpeg + audiowaveform', () => {
  expect(report(run)).toContain(
    '| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |\n' +
      '|---|---|---|---|---|---|---|---|---|---|\n' +
      '| Fixture: sine, separate audio, fMP4 | 6 s | 38 ms (33–46) | 0.10 MB | 1 + 1 + 4 | 379 ms | 0.98 MB | 1208 / 1206 | 1.28 | 0.51 |',
  );
});

test('says what ran it', () => {
  const page = report(run);
  expect(page).toContain('bench/results/2026-11-24-1a067d6.json');
  expect(page).toContain('Chromium 156.0.8078.4, Apple M4, darwin, headless.');
  expect(page).toContain('median of 5 runs');
});
