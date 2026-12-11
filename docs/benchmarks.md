# Benchmarks

What `peaks(url, 480)` and `thumbnails(url)` cost in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-12-11-9d1cd0b.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 97 ms (90–135) | 899 ms (775–1482) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 145 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 96 ms (92–105) | 1456 ms (881–1589) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 235 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 127 ms (126–169) | 2941 ms (2835–3266) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 474 ms | 0.97 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 286 ms (263–345) | 1495 ms (1390–1547) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 141 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 259 ms (232–296) | 2269 ms (2214–2325) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 215 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 318 ms (305–330) | 9458 ms (9439–9487) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 895 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 26 ms (25–34) | 43 ms (38–47) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 433 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 41 ms (35–54) | 63 ms (58–81) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 623 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 48 ms (46–58) | 88 ms (87–113) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 880 ms | 1.10 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 25 ms (24–28) | 38 ms (35–44) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 380 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 34 ms (28–36) | 55 ms (50–63) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 550 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 62 ms (40–80) | 106 ms (83–132) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 1052 ms | 1.08 MB |

## thumbnails()

A frame at the start of each segment of the cheapest video, at its own width, measured like the peaks above. Per minute is per minute of the stream's audio, from the table above.

| Stream | Network | Frames | First frame | All frames | Long tasks | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 94 | 131 ms (126–132) | 912 ms (740–1042) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 147 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 94 | 135 ms (131–160) | 572 ms (526–1071) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 92 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 94 | 219 ms (212–814) | 2064 ms (1745–7677) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 333 ms | 0.64 MB |
| Mux BBB (muxed audio, TS) | unlimited | 64 | 396 ms (324–400) | 937 ms (877–1002) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 89 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 64 | 427 ms (375–461) | 2307 ms (2184–2392) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 218 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 64 | 1058 ms (1035–1099) | 9356 ms (9322–9362) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 885 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 3 | 32 ms (30–37) | 34 ms (32–38) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 337 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 3 | 45 ms (38–50) | 46 ms (40–51) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 460 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 3 | 58 ms (54–63) | 59 ms (56–67) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 587 ms | 0.38 MB |
| Fixture: sine, muxed, TS | unlimited | 3 | 34 ms (29–37) | 37 ms (30–40) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 366 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 3 | 42 ms (41–50) | 44 ms (43–52) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 442 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 3 | 86 ms (79–112) | 89 ms (81–117) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 882 ms | 1.08 MB |

## ffmpeg + audiowaveform

The backend way on the same rendition `peaks()` decodes: ffprobe finds the first frame of the cheapest video, where `peaks()` starts, ffmpeg decodes the audio from there to a 16-bit WAV, and audiowaveform makes the peaks (`-z 480 -b 16`), on the same machine, with no cap on the download. A cell is the median of 5 runs, with the range in brackets. Downloaded is what the logs of ffprobe and ffmpeg say they opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 372 s | 2112 ms (1978–2715) | 6.05 MB | 2 + 2 + 96 | 340 ms | 0.98 MB | 74472 / 74472 | 1.49 | 0.53 |
| Mux BBB (muxed audio, TS) | 634 s | 4084 ms (3867–4220) | 23.11 MB | 2 + 0 + 66 | 386 ms | 2.19 MB | 116532 / 116532 | 1.49 | 0.54 |
| Fixture: sine, separate audio, fMP4 | 6 s | 85 ms (68–147) | 0.12 MB | 2 + 2 + 6 | 844 ms | 1.22 MB | 1204 / 1204 | 1.28 | 0.51 |
| Fixture: sine, muxed, TS | 6 s | 153 ms (124–372) | 0.18 MB | 2 + 0 + 5 | 1527 ms | 1.77 MB | 1204 / 1204 | 1.18 | 0.51 |

## ffmpeg sprite

The backend way to the frames `thumbnails()` decodes, on the same machine, with no cap on the download: ffmpeg decodes only the keyframes of the cheapest video (`-skip_frame nokey`), keeps the one at each segment start, and tiles them 10 to a row into one JPEG, at their own width. `thumbnails()` stops at the decoded frames; the tiling and the JPEG took no measurable time on Shaka. A cell is the median of 5 runs, with the range in brackets. Downloaded is what ffmpeg's log says it opened, each file sized by its Content-Length. Per minute is per minute of the stream's audio.

| Stream | Frames (browser / ffmpeg) | All frames | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 94 / 94 | 1493 ms (1413–1752) | 3.96 MB | 1 + 1 + 94 | 241 ms | 0.64 MB |
| Mux BBB (muxed audio, TS) | 64 / 64 | 3079 ms (2919–3227) | 22.42 MB | 1 + 0 + 64 | 291 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | 3 / 3 | 40 ms (34–55) | 0.04 MB | 1 + 1 + 3 | 394 ms | 0.37 MB |
| Fixture: sine, muxed, TS | 3 / 3 | 48 ms (42–74) | 0.11 MB | 1 + 0 + 3 | 482 ms | 1.08 MB |
