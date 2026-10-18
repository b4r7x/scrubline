# Structure

```
src/                 the library
  core/              shared by waveform and thumbnails
    audio/
      source.ts      pickAudioSource: separate audio rendition, else lowest variant
      source.test.ts
playground/          dev page: hls.js player + playlist inspector + network log
e2e/                 Playwright tests of the library in Chromium (pnpm e2e), one folder per feature
fixtures/            small HLS streams made by ffmpeg, served by the playground at /
  generate.sh        rebuilds them (pnpm fixtures)
  sine/separate/     like the Shaka stream: fMP4, 3 video variants + one audio rendition
  sine/muxed/        like the Mux stream: TS, 3 variants with muxed audio
docs/
streams.json         test streams (label + URL): the two public ones and the two fixtures
```

`src/waveform/` and `src/thumbnails/` don't exist yet. Same for the `scrubline/waveform` and `scrubline/thumbnails` entry points.

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/source.ts`, not `core/audio-source.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Unit tests sit next to the file they test: `source.test.ts` beside `source.ts`. A feature that needs a real browser (WebCodecs, a worker, real fetches) also gets a `*.spec.ts` in `e2e/`, in a folder named after it: `e2e/waveform/`, later `e2e/thumbnails/`. Those run the library against the fixtures and check what it returns. There are none yet, because nothing in `src/` needs a browser so far. Playwright starts the dev server on port 5180 by itself.

The playground isn't tested. It's a tool for looking at streams, it doesn't ship, and when it breaks you see it the next time you open it.

`playground/` imports from `src/`, never the other way around. The playground isn't part of the package.

Fixtures are committed, not built on install. `generate.sh` produces the same bytes every run, so rerunning it doesn't show up in git. Both fixtures carry the same 6 s of a 440 Hz sine at amplitude 0.5, so a test knows what the audio should be.

Anything that touches Mediabunny lives in one module. That way we can swap it for our own demuxer later without changing the API.

## Playground

Laid out after [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md), minus the React bits.

```
playground/
  index.html             #controls, the <video>, #panels; everything else is built in code
  app/
    main.ts              load(url): new Hls, attach every feature, loadSource
  lib/
    hls.ts               createHls(video): our hls.js setup in one place
  components/            shared by features
    table.ts
    heading.ts
  features/
    player/
      components/
        url-form.ts      URL input + preset buttons
        error.ts         last hls.js error
    manifest/
      attach.ts          MANIFEST_PARSED → variants, renditions, verdict
      components/
        variants.ts
        renditions.ts
        verdict.ts       calls pickAudioSource from src/
    playlists/
      attach.ts          LEVEL_LOADED + AUDIO_TRACK_LOADED → one row per playlist
      utils/
        container.ts     fMP4 or TS
    network/
      attach.ts          every load event → request log + totals
      types.ts
      utils/
        totals.ts        requests and bytes per type
      components/
        log.ts
        totals.ts
```

### Rules

A feature is one panel. Its `attach.ts` exports `attachX(hls, root)`. That function builds the panel's DOM, subscribes to the hls.js events it cares about, and keeps its state in a closure. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code.

A feature only gets the folders it needs. `components/` returns DOM, `utils/` is plain logic with no DOM, `types.ts` is for the feature's types.

Imports go one way: shared (`components/`, `lib/`, `src/`, `streams.json`) → `features/` → `app/`. Features never import each other. If two of them need the same thing, it moves to shared.

No barrel `index.ts` files. Import the file itself.

Want a new panel, say the waveform? Add `features/waveform/` and one `attachWaveform(hls, panels)` line in `app/main.ts`.

These rules aren't enforced by a linter yet, only by review.
