# Benchmarks

What `peaks(url, 480)` and `thumbnails(url)` cost in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-11-26-f9b1056.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 748 ms (736–1592) | 1350 ms (1298–10071) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 218 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 743 ms (740–803) | 1331 ms (1313–1366) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 214 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 750 ms (326–836) | 3170 ms (2748–3260) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 511 ms | 0.97 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 228 ms (218–279) | 1214 ms (1200–1294) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 115 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 228 ms (227–235) | 2202 ms (2180–2419) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 208 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 287 ms (281–540) | 9369 ms (9360–9622) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 886 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 25 ms (23–32) | 38 ms (36–47) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 376 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 25 ms (24–26) | 41 ms (40–43) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 404 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 38 ms (37–40) | 77 ms (74–78) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 762 ms | 1.10 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 23 ms (22–24) | 36 ms (34–38) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 354 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 27 ms (25–30) | 44 ms (41–47) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 442 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 37 ms (34–42) | 78 ms (76–86) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 776 ms | 1.08 MB |

## thumbnails()

A frame at the start of each segment of the cheapest video, at its own width, measured like the peaks above. Per minute is per minute of the stream's audio, from the table above.

| Stream | Network | Frames | First frame | All frames | Long tasks | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 94 | 840 ms (768–1441) | 1051 ms (990–10768) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 169 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 94 | 774 ms (350–822) | 1165 ms (705–1192) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 188 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 94 | 858 ms (850–900) | 2393 ms (2368–2422) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 386 ms | 0.64 MB |
| Mux BBB (muxed audio, TS) | unlimited | 64 | 330 ms (326–337) | 773 ms (725–826) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 73 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 64 | 399 ms (395–408) | 2136 ms (2126–2153) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 202 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 64 | 1025 ms (1013–1027) | 9268 ms (9253–9268) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 877 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 3 | 23 ms (22–25) | 24 ms (23–26) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 235 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 3 | 29 ms (27–31) | 30 ms (28–32) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 296 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 3 | 42 ms (40–46) | 43 ms (42–47) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 426 ms | 0.38 MB |
| Fixture: sine, muxed, TS | unlimited | 3 | 25 ms (25–27) | 27 ms (26–29) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 265 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 3 | 37 ms (31–40) | 38 ms (32–41) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 382 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 3 | 69 ms (68–75) | 71 ms (70–77) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 707 ms | 1.08 MB |

## ffmpeg + audiowaveform

The backend way on the same rendition `peaks()` decodes: ffprobe finds the first frame of the cheapest video, where `peaks()` starts, ffmpeg decodes the audio from there to a 16-bit WAV, and audiowaveform makes the peaks (`-z 480 -b 16`), on the same machine, with no cap on the download. A cell is the median of 5 runs, with the range in brackets. Downloaded is what the logs of ffprobe and ffmpeg say they opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 372 s | 2028 ms (1947–2761) | 6.05 MB | 2 + 2 + 96 | 327 ms | 0.98 MB | 74472 / 74472 | 1.49 | 0.53 |
| Mux BBB (muxed audio, TS) | 634 s | 3337 ms (3266–3472) | 23.11 MB | 2 + 0 + 66 | 316 ms | 2.19 MB | 116532 / 116532 | 1.49 | 0.54 |
| Fixture: sine, separate audio, fMP4 | 6 s | 57 ms (54–64) | 0.12 MB | 2 + 2 + 6 | 565 ms | 1.22 MB | 1204 / 1204 | 1.28 | 0.51 |
| Fixture: sine, muxed, TS | 6 s | 80 ms (76–85) | 0.18 MB | 2 + 0 + 5 | 795 ms | 1.77 MB | 1204 / 1204 | 1.18 | 0.51 |

## ffmpeg sprite

The backend way to the frames `thumbnails()` decodes, on the same machine, with no cap on the download: ffmpeg decodes only the keyframes of the cheapest video (`-skip_frame nokey`), keeps the one at each segment start, and tiles them 10 to a row into one JPEG, at their own width. `thumbnails()` stops at the decoded frames; the tiling and the JPEG took no measurable time on Shaka. A cell is the median of 5 runs, with the range in brackets. Downloaded is what ffmpeg's log says it opened, each file sized by its Content-Length. Per minute is per minute of the stream's audio.

| Stream | Frames (browser / ffmpeg) | All frames | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 94 / 94 | 1466 ms (1432–1543) | 3.96 MB | 1 + 1 + 94 | 236 ms | 0.64 MB |
| Mux BBB (muxed audio, TS) | 64 / 64 | 2541 ms (2493–2635) | 22.42 MB | 1 + 0 + 64 | 240 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | 3 / 3 | 32 ms (30–33) | 0.04 MB | 1 + 1 + 3 | 315 ms | 0.37 MB |
| Fixture: sine, muxed, TS | 3 / 3 | 36 ms (34–39) | 0.11 MB | 1 + 0 + 3 | 359 ms | 1.08 MB |
