# Benchmarks

What `peaks(url, 480)` and `thumbnails(url)` cost in Chromium on the streams in [streams.json](../streams.json). `pnpm bench` wrote this page from `bench/results/2026-11-26-2d58297-dirty.json`.

Chromium 156.0.8078.4, Apple M4, darwin, headless. Each run starts in a fresh browser context, so nothing is cached, and the download is capped at the network's speed. A cell is the median of 5 runs, with the range in brackets. Long tasks is the time the page's thread spent in tasks longer than 50 ms. Requests are playlists + init segments + media segments.

| Stream | Network | Audio | First peaks | All peaks | Long tasks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 372 s | 744 ms (738–793) | 1298 ms (1268–1344) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 209 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 372 s | 751 ms (741–1071) | 1372 ms (1333–1680) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 221 ms | 0.97 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 372 s | 752 ms (745–853) | 3255 ms (3169–3795) | 0 ms (0–0) | 6.02 MB | 3 + 2 + 95 | 524 ms | 0.97 MB |
| Mux BBB (muxed audio, TS) | unlimited | 634 s | 221 ms (212–356) | 1188 ms (1161–2699) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 112 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 634 s | 229 ms (223–238) | 2166 ms (2152–2225) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 205 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 634 s | 277 ms (273–290) | 9347 ms (9335–9410) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 884 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 6 s | 22 ms (21–23) | 33 ms (33–35) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 328 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 6 s | 25 ms (24–27) | 42 ms (40–44) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 417 ms | 1.10 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 6 s | 38 ms (36–40) | 77 ms (72–78) | 0 ms (0–0) | 0.11 MB | 3 + 2 + 5 | 764 ms | 1.10 MB |
| Fixture: sine, muxed, TS | unlimited | 6 s | 21 ms (20–22) | 33 ms (31–34) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 331 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 6 s | 24 ms (22–29) | 41 ms (39–47) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 412 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 6 s | 36 ms (33–38) | 78 ms (74–80) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 774 ms | 1.08 MB |

## thumbnails()

A frame at the start of each segment of the cheapest video, at its own width, measured like the peaks above. Per minute is per minute of the stream's audio, from the table above.

| Stream | Network | Frames | First frame | All frames | Long tasks | Downloaded | Requests | All frames per minute | Downloaded per minute |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | unlimited | 94 | 1432 ms (779–1655) | 10535 ms (973–11047) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 1698 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 100 Mbps | 94 | 792 ms (765–872) | 1161 ms (1104–1221) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 187 ms | 0.64 MB |
| Shaka BBB (separate audio, fMP4) | 20 Mbps | 94 | 871 ms (866–926) | 2433 ms (2399–2491) | 0 ms (0–0) | 3.97 MB | 2 + 1 + 94 | 392 ms | 0.64 MB |
| Mux BBB (muxed audio, TS) | unlimited | 64 | 312 ms (299–331) | 721 ms (712–901) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 68 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 100 Mbps | 64 | 407 ms (386–415) | 2141 ms (2108–2161) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 203 ms | 2.12 MB |
| Mux BBB (muxed audio, TS) | 20 Mbps | 64 | 1016 ms (1011–1016) | 9257 ms (9252–9260) | 0 ms (0–0) | 22.46 MB | 2 + 0 + 64 | 876 ms | 2.12 MB |
| Fixture: sine, separate audio, fMP4 | unlimited | 3 | 23 ms (23–24) | 24 ms (24–25) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 242 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 100 Mbps | 3 | 28 ms (27–35) | 29 ms (28–37) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 290 ms | 0.38 MB |
| Fixture: sine, separate audio, fMP4 | 20 Mbps | 3 | 44 ms (39–45) | 45 ms (40–46) | 0 ms (0–0) | 0.04 MB | 2 + 1 + 3 | 449 ms | 0.38 MB |
| Fixture: sine, muxed, TS | unlimited | 3 | 23 ms (23–24) | 25 ms (24–26) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 245 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 100 Mbps | 3 | 33 ms (31–37) | 35 ms (32–38) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 346 ms | 1.08 MB |
| Fixture: sine, muxed, TS | 20 Mbps | 3 | 71 ms (65–71) | 72 ms (67–73) | 0 ms (0–0) | 0.11 MB | 2 + 0 + 3 | 720 ms | 1.08 MB |

## ffmpeg + audiowaveform

The backend way on the same rendition `peaks()` decodes: ffprobe finds the first frame of the cheapest video, where `peaks()` starts, ffmpeg decodes the audio from there to a 16-bit WAV, and audiowaveform makes the peaks (`-z 480 -b 16`), on the same machine, with no cap on the download. A cell is the median of 5 runs, with the range in brackets. Downloaded is what the logs of ffprobe and ffmpeg say they opened, each file sized by its Content-Length. The last three columns compare the browser's peaks, scaled to 16 bits, with audiowaveform's over the values both have, in 16-bit steps.

| Stream | Audio | All peaks | Downloaded | Requests | All peaks per minute of audio | Downloaded per minute of audio | Peaks (browser / audiowaveform) | Largest difference | Mean difference |
|---|---|---|---|---|---|---|---|---|---|
| Shaka BBB (separate audio, fMP4) | 372 s | 2226 ms (2079–2617) | 6.05 MB | 2 + 2 + 96 | 359 ms | 0.98 MB | 74472 / 74472 | 1.49 | 0.53 |
| Mux BBB (muxed audio, TS) | 634 s | 3190 ms (3135–3215) | 23.11 MB | 2 + 0 + 66 | 302 ms | 2.19 MB | 116532 / 116532 | 1.49 | 0.54 |
| Fixture: sine, separate audio, fMP4 | 6 s | 58 ms (56–61) | 0.12 MB | 2 + 2 + 6 | 574 ms | 1.22 MB | 1204 / 1204 | 1.28 | 0.51 |
| Fixture: sine, muxed, TS | 6 s | 56 ms (56–57) | 0.18 MB | 2 + 0 + 5 | 561 ms | 1.77 MB | 1204 / 1204 | 1.18 | 0.51 |
