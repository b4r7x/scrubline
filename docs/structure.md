# Structure

```
src/                 the library
  index.ts           what `scrubline` exports: audioInfo, decodeAudio, peaks, columns, createWaveform
  core/              shared by waveform and thumbnails
    audio/
      decode.ts      decodeAudio(url): picks the audio track, yields decoded PCM chunks
                     audioInfo(url): that track's duration, sample rate and channels, without decoding
      types.ts       AudioChunk, AudioInfo
  waveform/
    peaks.ts         peaks(url, samplesPerPeak): min/max pairs as audiowaveform makes them, in batches with the sample rate
    peaks.test.ts
    columns.ts       columns(pairs, secondsPerPeak, duration, width): one min/max per pixel column
    columns.test.ts
    create.ts        createWaveform({ container, media, url }): a canvas that fills in while it decodes, with a playhead;
                     an EventTarget that fires load or error, and destroy()
    element.ts       <scrubline-waveform src for>: createWaveform as a custom element (`scrubline/element`) in a shadow root,
                     drawn again when src or for changes, with load and error events like <img>
    react.tsx        <Waveform url media onLoad onError>: createWaveform as a React component (`scrubline/react`)
    types.ts         PeakBatch, WaveformOptions, Waveform and its events, WaveformProps
playground/          dev page: hls.js player + the waveform of its audio; its own package
e2e/                 Playwright tests of the library in Chromium (pnpm e2e), one folder per feature
  audio/decode.spec.ts
  audio/info.spec.ts
  waveform/peaks.spec.ts
  waveform/waveform.spec.ts  screenshots of the three ways to put the waveform in a page, of the element set up
                             in other orders or inside a shadow root; and what each does on an error
fixtures/            small HLS streams made by ffmpeg, served by the playground at /
  generate.sh        rebuilds them (pnpm fixtures)
  sine/separate/     like the Shaka stream: fMP4, 3 video variants + one audio rendition
  sine/muxed/        like the Mux stream: TS, 3 variants with muxed audio
docs/
streams.json         test streams (label + URL): the two public ones and the two fixtures
package.json         the scrubline package; `exports` has `scrubline`, `scrubline/element` and `scrubline/react`
pnpm-workspace.yaml  the root package + playground/
```

`src/thumbnails/` doesn't exist yet. Neither do the `scrubline/waveform` and `scrubline/thumbnails` entry points.

The waveform comes in layers, and each one is public. `audioInfo`, `peaks` and `columns` only compute, so you can draw the data your own way. `createWaveform` puts them together on a canvas. The custom element and the React component wrap `createWaveform`: they make a new one whenever their inputs change and pass on its `load` and `error` events, the React component as `onLoad` and `onError`.

The custom element and React have their own entry points. Defining `<scrubline-waveform>` is a side effect, and `sideEffects` in `package.json` names only `element.ts`, so an app that imports just `scrubline` gets no element. Nor does it pull in React, which is an optional peer dependency. A Vite build of an app that imports only `peaks` has none of the drawing code in it.

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/decode.ts`, not `core/audio-decode.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Unit tests sit next to the file they test. e2e specs go in `e2e/<feature>/`. The rest is in [testing.md](testing.md).

The playground is a separate package in the pnpm workspace. It depends on `scrubline` (`workspace:*`) and imports it by name, `import { decodeAudio } from 'scrubline'`, like an app that installed it. It never reaches into `src/` by path, and `src/` never imports the playground. That also keeps `hls.js` in the playground's dependencies: the library doesn't use it.

`exports` in the root `package.json` points straight at the TypeScript source, so a save shows up in the playground without a build. That's fine for the workspace but can't be published as is. A build into `dist/` comes when we publish.

Fixtures are committed, not built on install. `generate.sh` produces the same bytes every run, so rerunning it doesn't show up in git. Both fixtures carry the same 6 s of a 440 Hz sine at amplitude 0.5, so a test knows what the audio should be.

Anything that touches Mediabunny lives in one module. That way we can swap it for our own demuxer later without changing the API.

## Playground

Laid out after [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md), minus the React bits.

```
playground/
  package.json           depends on hls.js and scrubline
  index.html             #controls, the <video>, #panels; everything else is built in code
  app/
    main.ts              load(url): new Hls, attach every feature, loadSource
  features/
    player/
      components/
        url-form.ts      URL input + preset buttons from streams.json, the choice kept in ?url=
    audio/
      attach.ts          audioInfo from scrubline: duration, sample rate, channels
    waveform/
      attach.ts          createWaveform from scrubline under the player, following its playback
```

### Rules

A feature is one panel. Its `attach.ts` exports `attachX(url, root)`, plus the `<video>` if the panel follows playback, as the waveform does. That function builds the panel's DOM and keeps its state in a closure. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code. A panel that keeps working after it's drawn returns something `main.ts` can destroy on the next load, the way the waveform returns its `Waveform`.

A feature only gets the folders it needs: `components/` for DOM, `utils/` for plain logic, `types.ts` for its types.

Imports go one way: shared (`scrubline`, `streams.json`, and `components/` or `lib/` once something is shared) → `features/` → `app/`. Features never import each other. If two of them need the same thing, it moves to shared.

No barrel `index.ts` files. Import the file itself.

Want a new panel, say thumbnails? Add `features/thumbnails/` and one `attachThumbnails(url, panels)` line in `app/main.ts`.

These rules aren't enforced by a linter yet, only by review.
