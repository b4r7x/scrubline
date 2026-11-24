# Benchmarks

What `peaks(url, 480)` costs in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-11-24-f2bda44.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 612 ms (271–1179) | 1519 ms (1234–13067) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 245 ms | 0.96 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 1005 ms (297–1627) | 1632 ms (1090–10223) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 263 ms | 0.96 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 419 ms (407–1083) | 5040 ms (2954–7520) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 812 ms | 0.96 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 389 ms (354–691) | 2146 ms (2054–2993) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 203 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 523 ms (419–697) | 2607 ms (2448–3082) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 247 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 831 ms (821–1378) | 9387 ms (9297–9900) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 888 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 25 ms (21–35) | 38 ms (32–51) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 379 ms | 0.99 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 35 ms (32–42) | 47 ms (43–60) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 470 ms | 0.99 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 67 ms (63–70) | 80 ms (74–84) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 796 ms | 0.99 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 27 ms (22–28) | 41 ms (36–49) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 409 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 31 ms (27–68) | 43 ms (37–81) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 426 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 62 ms (59–63) | 74 ms (69–75) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 737 ms | 1.08 MB |
