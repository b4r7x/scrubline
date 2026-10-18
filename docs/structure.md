# Structure

```
src/                 the library
  core/              shared by waveform and thumbnails
    audio/
      source.ts      pickAudioSource: separate audio rendition, else lowest variant
      source.test.ts
playground/          dev page: hls.js player + playlist inspector + network log
  index.html
  main.ts            player, presets, wiring
  inspect.ts         variants, audio renditions, audio source verdict, media playlists
  network.ts         request log with per-type totals
  table.ts           table rendering helper
docs/
```

`src/waveform/` and `src/thumbnails/` don't exist yet. Same for the `scrubline/waveform` and `scrubline/thumbnails` entry points.

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/source.ts`, not `core/audio-source.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Tests sit next to the file they test: `source.test.ts` beside `source.ts`.

`playground/` imports from `src/`, never the other way around. The playground isn't part of the package.

Anything that touches Mediabunny lives in one module. That way we can swap it for our own demuxer later without changing the API.
