# Benchmarks

What `peaks(url, 480)` costs in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-11-25-f9695f2.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 90 ms (88–107) | 687 ms (655–6312) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 111 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 88 ms (86–92) | 701 ms (686–761) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 113 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 127 ms (126–131) | 2545 ms (2540–2553) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 410 ms | 0.97 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 234 ms (214–295) | 1248 ms (1166–1721) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 118 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 225 ms (215–232) | 2171 ms (2144–2202) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 205 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 278 ms (268–290) | 9345 ms (9330–9354) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 884 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 19 ms (18–24) | 30 ms (29–36) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 294 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 21 ms (20–22) | 37 ms (36–38) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 368 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 41 ms (39–43) | 79 ms (77–81) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 787 ms | 1.10 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 18 ms (17–19) | 29 ms (28–30) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 289 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 21 ms (21–24) | 37 ms (37–40) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 371 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 38 ms (35–41) | 79 ms (75–82) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 787 ms | 1.08 MB |

## ffmpeg + audiowaveform

The backend way on the same rendition `peaks()` decodes: ffprobe finds the first frame of the cheapest video, where `peaks()` starts, ffmpeg decodes the audio from there to a 16-bit WAV, and audiowaveform makes the peaks (`-z 480 -b 16`), on the same machine, with no cap on the download. A cell is the median of 5 runs, with the range in brackets. Downloaded is what the logs of ffprobe and ffmpeg say they opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 372 s | 1764 ms (1648–1817) | 6.05 MB | 2 + 2 + 96 | 284 ms | 0.98 MB | 74472 / 74472 | 1.49 | 0.53 |
| Mux BBB (muxed audio, TS) | 634 s | 3370 ms (3225–3534) | 23.11 MB | 2 + 0 + 66 | 319 ms | 2.19 MB | 116532 / 116532 | 1.49 | 0.54 |
| Fixture: sine, separate audio, fMP4 | 6 s | 49 ms (49–55) | 0.12 MB | 2 + 2 + 6 | 489 ms | 1.22 MB | 1204 / 1204 | 1.28 | 0.51 |
| Fixture: sine, muxed, TS | 6 s | 51 ms (49–53) | 0.18 MB | 2 + 0 + 5 | 509 ms | 1.77 MB | 1204 / 1204 | 1.18 | 0.51 |
