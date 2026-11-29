# scrubline

A browser TypeScript library: give it an HLS playlist (m3u8), get back thumbnail sprite sheets + WebVTT and waveform peaks. Works for recordings and live streams.

Status: idea (2026-10-18). The name is free on npm.

## Why

- Scrubbing previews (thumbnails on the seek bar) and a waveform of the whole recording without waiting for a backend.
- Beats server-side generation for **live** and for **previews right after recording**. For finished recordings with our own backend, server-side (ffmpeg + audiowaveform) still makes sense.
- Know-how and control over our own use case at work, then open source (MIT).

## API (sketch)

```ts
const preview = await createHlsPreview('https://…/master.m3u8', {
  sprite:   { interval: 10, width: 160, columns: 10 },
  waveform: { pointsPerSecond: 20 },
});

preview.sprites  // Blob[]
preview.vtt      // WebVTT: time range → sprite region
preview.peaks    // per-channel peaks, ready for wavesurfer.js
```

Output formats must be standard so the library can replace a server-side step without UI changes:
- WebVTT with sprites (`#xywh=`) — works with e.g. videojs-vtt-thumbnails
- peaks compatible with wavesurfer.js (optionally audiowaveform JSON format)

## How it works

1. Master playlist → pick the **I-frame playlist** for thumbnails (the **lowest-quality rendition** when there's none) and the **separate audio rendition** for the waveform (we assume our playlists have both — to be confirmed).
2. Thumbnails: keyframe timestamps → decode only those → compose the sprite on an `OffscreenCanvas`.
3. Waveform: decode audio → min/max per bucket.
4. Results streamed (first thumbnails after ~1 s). The waveform decodes on the page's thread unless you plug in its Web Worker, `scrubline/worker` (see [docs/worker.md](docs/worker.md)).
5. Live: Mediabunny reloads the media playlist every target duration. The waveform and the strip are drawn again as it grows, `peaks()` and `thumbnails()` keep yielding, and all of them end at `#EXT-X-ENDLIST`. `sprite()` and `vtt()` take whatever frames you collected.

Demux + decode: **Mediabunny** (MPL-2.0) + WebCodecs. All code touching Mediabunny lives in `src/core/audio/`, `src/core/hls/` and `src/core/video/`, so it can later be swapped for our own demuxer without changing the API.

## What a 1h recording costs

CPU (estimates, except peaks): keyframes every 10 s ~1–3 s, audio decode a few s, peaks **~0.26 s (measured, M4, Node 22)**.

Network dominates:

| What we download | 1h | 100 Mbps | 20 Mbps |
|---|---|---|---|
| 1080p 3 Mbps, muxed (naive) | ~1.35 GB | ~1.8 min | ~9 min |
| lowest video 144p 85 kbps, separate (thumbnails, measured on Shaka) | 38 MB | 11 s | 23 s |
| audio 128 kbps, separate (waveform, measured on Shaka) | 58 MB | 13 s | 31 s |
| lowest variant 283 kbps, muxed (waveform or thumbnails, measured on Mux) | 127 MB | 12 s | 53 s |
| 360p segment heads only (Range) + audio | ~tens to 100 MB (estimate) | a few s | ~30–40 s |

The three measured rows are an hour of what `peaks()` and `thumbnails()` took in Chromium on the example streams (the time and megabytes per minute of audio × 60, at 5 runs per speed), from [docs/benchmarks.md](docs/benchmarks.md). They count decoding as well as the download. The other rows are download estimates. `thumbnails()` reads one frame per segment, so on the muxed stream it fetches the same segments as `peaks()`. At 20 Mbps on the separate stream, `peaks()` took 3.2 s for 6.0 MB that take 2.4 s at that speed, and `thumbnails()` took 2.4 s for 4.0 MB that take 1.6 s. On the muxed stream they took 9.4 s and 9.3 s for 22.5 MB that take 9.0 s. The example streams come from public CDNs, whose edge cache moves these times more than the code does. In this run, at every speed, the separate stream waited 0.74–0.75 s for its first peaks and 0.77–0.86 s for its first frame. When that wait wasn't there (`bench/results/2026-11-25-f9695f2.json`, on the same peaks code), the first peaks came after 0.09–0.13 s, and an hour of the separate stream took 7 s at 100 Mbps and 25 s at 20 Mbps. Single runs also stall: with no cap on the download, one of this run's five took 10.1 s for the separate stream's `peaks()` and one 10.8 s for its `thumbnails()`, where the medians are 1.35 s and 1.05 s.

### In the browser or on a server

On the same machine, with no cap on the download, ffprobe, ffmpeg and audiowaveform took 2.0 s on the separate example and 3.3 s on the muxed one, where `peaks()` in Chromium took 1.4 s and 1.2 s. Both fetch the same segments. For the thumbnails, ffmpeg made a sprite of the same frames, one at each segment start (94 and 64), in 1.5 s and 2.5 s, where `thumbnails()` took 1.1 s and 0.8 s, also from the same segments. A server does it once per recording and hands every viewer the peaks or the sprite; the browser does it once per viewer, and the cache keeps it to once per browser.

On all four streams the two give the same number of peaks, and the same values within 1.5 of 32,768 steps and 0.5 on average, since both start at the cheapest video's first frame. The tables are in [docs/benchmarks.md](docs/benchmarks.md).

## Phases

1. **Spike** on our real playlists: does Mediabunny read them, timing, bytes transferred.
2. **MVP**: recordings (VOD) → sprite + VTT + peaks, worker, streamed results.
3. **Live**: incremental updates.
4. **Optional: own demuxer** (TS + H.264 + AAC) — if measurements show thumbnail bandwidth hurts. Enables fetching only the start of each segment (HTTP Range) up to the first complete keyframe. WebCodecs accepts H.264 Annex B and AAC ADTS without `description`, so it's a few hundred lines (estimate).
5. **Open source**: extract from the company project.

## Open questions

- Segments: `.ts` or fMP4/CMAF? Codec (H.264 / HEVC)? Encryption (AES-128 / SAMPLE-AES / DRM)?
- Do our master playlists always have a low rendition and separate audio?
- Browser only, or Node too?
- Target browsers — WebCodecs: Chrome/Edge 94+, Firefox 130+ (desktop), Safari 26+; check `isConfigSupported()` at runtime.

## Licenses

- Our code: MIT. Mediabunny as a dependency (MPL-2.0, file-level copyleft): with no changes to its files there are no obligations beyond keeping license notices; changes to its files → publish them under MPL (ideally as an upstream PR).
- MIT/Apache/BSD building blocks in case of our own demuxer: hls-parser (MIT), m3u8-parser / mux.js / mpegts.js (Apache-2.0), mp4box (BSD-3), wavesurfer.js (BSD-3).
- Avoid: waveform-data / peaks.js (LGPL-3.0), @remotion/media-parser (custom license), web-demuxer (no license).

## Competition (as of 2026-10-18)

No package found that does "HLS → sprite sheet + WebVTT + peaks" (checked ~40 packages in the Mediabunny ecosystem + web search). Closest: plyr-stream-thumbs (Cloudflare Stream only), video-thumb-generator (2018, no sprites).

## Sources

- https://mediabunny.dev/blog/mediabunny-now-supports-hls
- https://mediabunny.dev/guide/media-sinks
- https://www.w3.org/TR/webcodecs-avc-codec-registration/
- https://www.w3.org/TR/2023/DNOTE-webcodecs-aac-codec-registration-20230825/
- https://wavesurfer.xyz/docs/peaks/
- https://www.mozilla.org/en-US/MPL/2.0/FAQ/
- https://www.testmuai.com/learning-hub/webcodecs-browser-support/
