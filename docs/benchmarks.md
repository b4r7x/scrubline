# Benchmarks

What `peaks(url, 480)` costs in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-11-24-ccc9dba.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 273 ms (268–293) | 1592 ms (831–1787) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 256 ms | 0.96 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 269 ms (262–288) | 1890 ms (892–3126) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 304 ms | 0.96 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 381 ms (351–405) | 2714 ms (2652–3955) | 0 ms (0–0) | 5.96 MB | 2 + 1 + 94 | 437 ms | 0.96 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 405 ms (344–481) | 1688 ms (1557–2066) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 160 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 390 ms (381–712) | 2298 ms (2205–3022) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 217 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 797 ms (541–833) | 9263 ms (9261–9308) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 876 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 24 ms (21–26) | 34 ms (32–36) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 337 ms | 0.99 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 30 ms (27–30) | 39 ms (37–41) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 388 ms | 0.99 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 62 ms (59–64) | 73 ms (68–75) | 0 ms (0–0) | 0.10 MB | 2 + 1 + 4 | 724 ms | 0.99 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 17 ms (16–21) | 27 ms (26–30) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 272 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 25 ms (25–29) | 36 ms (36–40) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 361 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 62 ms (59–64) | 73 ms (70–75) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 724 ms | 1.08 MB |

## ffmpeg + audiowaveform

The backend way on the same rendition `peaks()` decodes: ffmpeg decodes it to a 16-bit WAV and audiowaveform makes the peaks (`-z 480 -b 16`), on the same machine, with no cap on the download. A cell is the median of 5 runs, with the range in brackets. Downloaded is what ffmpeg's log says it opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 372 s | 2904 ms (1954–3906) | 5.96 MB | 1 + 1 + 94 | 468 ms | 0.96 MB | 74476 / 74472 | 32376.81 | 1766.79 |
| Mux BBB (muxed audio, TS) | 634 s | 3715 ms (3387–4166) | 22.42 MB | 1 + 0 + 64 | 351 ms | 2.12 MB | 116532 / 116532 | 11970.31 | 2.09 |
| Fixture: sine, separate audio, fMP4 | 6 s | 36 ms (34–44) | 0.10 MB | 1 + 1 + 4 | 356 ms | 0.98 MB | 1208 / 1208 | 1.28 | 0.51 |
| Fixture: sine, muxed, TS | 6 s | 38 ms (37–40) | 0.11 MB | 1 + 0 + 3 | 374 ms | 1.07 MB | 1208 / 1208 | 1.33 | 0.50 |
