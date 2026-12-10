# Structure

```
src/                 the library
  index.ts           `scrubline`: the functions and their types
  element.ts         `scrubline/element`: importing it defines <scrubline-waveform> and <scrubline-thumbnails>
  react.ts           `scrubline/react`: <Waveform> and <Thumbnails> with their props
  react-18.browser.test.ts  the React tests' second run, on React 18
  core/              what the waveform and the thumbnails share
    audio/           decodes the audio track to PCM
    hls/             reads the playlists and fetches the segments ahead for Mediabunny
    video/           decodes frames of the cheapest video or of the I-frame playlist
    idb/             reads and writes an entry by key and version, for both caches
    events.ts        the typed addEventListener of both, and dispatchError, which reports an error nobody handles
  waveform/
    data/            peaks() and columns(): they only compute
    load/            decodes and caches the peaks, on the page or in the worker (`scrubline/worker`)
    draw/            createWaveform: the canvas, the playhead and the slider
    element/         <scrubline-waveform>
    react/           <Waveform>
    types.ts         the types the layers share, the props included
  thumbnails/
    data/            thumbnails(), sprite() and vtt(): they only compute
    draw/            createThumbnails: the strip on a canvas, and its cache
    element/         <scrubline-thumbnails>
    react/           <Thumbnails>
    types.ts         the types the layers share, the props included
playground/          the dev page, a package of its own (below)
site/                the project page, a package of its own (below)
fixtures/            small HLS streams, served at / by the playground and the browser tests
  generate.sh        rebuilds them with ffmpeg and audiowaveform (pnpm fixtures)
  live.ts            serves a fixture as a live stream that started at its first request
  held.ts            holds a fixture back until the test releases it: the worker test's latch
  sine/              the three streams; separate/ and muxed/ with audiowaveform's peaks.json and ffmpeg's frames/ to compare against
    separate/        like the Shaka stream: fMP4, 3 video variants + one audio rendition
    muxed/           like the Mux stream: TS, 3 variants with muxed audio
    heaac/           HE-AAC v2 audio in TS at 44.1 kHz, whose header says 22050 Hz mono
screenshots/         the pictures the drawing tests compare against
bench/               times peaks() and thumbnails() in Chromium against ffmpeg (pnpm bench [part of a label])
  results/           the last full run's JSON (earlier runs are in git history); the same run writes docs/benchmarks.md
docs/                the pages the README links to
streams.json         test streams for the playground and the bench: the two public ones and the two fixtures
package.json         the scrubline package; `exports` has `scrubline`, `scrubline/element`, `scrubline/react` and `scrubline/worker`
pnpm-workspace.yaml  the root package + playground/ + site/
```

Each feature has a folder per layer, and each layer is public. `data/` only computes. `draw/` puts it on a canvas with a factory, `createWaveform` or `createThumbnails`, and `element/` and `react/` wrap that factory and pass on its events.

`scrubline/element` and `scrubline/react` are entry points of their own. `sideEffects` in `package.json` names exactly the files with top-level effects, the element files and `worker.ts`, so an app that imports just `scrubline` defines no element. Nor does it pull in React. A Vite build of an app that imports only `peaks` has none of the drawing code in it.

The worker is an entry point too, `scrubline/worker`, which the app starts itself. The library never starts one, so it needs nothing from the bundler. Without it, `create.ts` loads `load.ts` with `import()`, and with it that chunk, Mediabunny included, is never fetched. More in [worker.md](worker.md).

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/decode.ts`, not `core/audio-decode.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Tests sit next to the file they test, in Node or in the browser. The rest is in [testing.md](testing.md).

Imports run one way: the entry files, then `waveform/` and `thumbnails/`, then `core/`. Nothing imports back up.

The two features don't import each other.

Only `src/core/audio/`, `src/core/hls/` and `src/core/video/` import Mediabunny. That way we can swap it for our own demuxer later without changing the API.

The playground and the site are packages of their own in the pnpm workspace. They depend on `scrubline` (`workspace:*`) and import it by name, `import { decodeAudio } from 'scrubline'`, like an app that installed it. They never reach into `src/` by path, and `src/` never imports them. That also keeps `hls.js` in their dependencies: the library doesn't use it.

`exports` in the root `package.json` points straight at the TypeScript source, so a save shows up in the playground without a build. That's fine for the workspace but can't be published as is. A build into `dist/` comes when we publish.

Fixtures are committed, not built on install. `generate.sh` produces the same bytes every run, so rerunning it doesn't show up in git. All three fixtures carry the same 6 s of a 440 Hz sine at amplitude 0.5, so a test knows what the audio should be.

## Playground

Laid out after [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md), minus the React bits.

```
playground/
  app/               main.ts: load(url) makes a new Hls, attaches every feature and loads the source
  features/          one folder per panel
    player/          the URL form, with a preset button per stream in streams.json
    audio/           audioInfo
    peaks/           peaks() on the page's thread, timed
    waveform/        createWaveform under the player, with appearance presets, the worker and a cache button
    thumbnails/      createThumbnails under the waveform, timed, with a cache button
```

### Rules

A feature is one panel. Its `attach.ts` exports `attachX(url, root)`, plus the `<video>` if the panel follows playback, as the waveform does, or lines up under the player, as the thumbnails do. That function builds the panel's DOM and keeps its state in a closure. A setting that should outlast a new URL, like the waveform's "Decode in a worker", is the exception: it sits at module level, with a comment that says why. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code. A panel that keeps working after it's drawn returns something `main.ts` can destroy on the next load, the way the waveform returns a function that destroys its `Waveform`.

A feature only gets the folders it needs: `components/` for DOM, `utils/` for plain logic, `types.ts` for its types.

Imports go one way: shared (`scrubline`, `streams.json`, and `components/` or `lib/` once something is shared) → `features/` → `app/`. Features never import each other. If two of them need the same thing, it moves to shared.

No barrel `index.ts` files. Import the file itself.

Want a new panel? Add `features/<name>/` and one `attach<Name>(url, panels)` line in `app/main.ts`.

These rules aren't enforced by a linter yet, only by review.

## Site

The project page: one page in Solid. Its code never imports `scrubline/react`, whose TSX would be checked against Solid's JSX. The React sample in `src/sections/samples/` is only shown, so the site's tsconfig leaves it out and the root's tsconfig checks it. `base: './'` lets the build sit at any path.

```
site/
  public/            copied into the build as is
    _headers         a year's cache for assets/, whose file names carry a hash, and nosniff and frame-ancestors 'none' on every path
  src/               main.tsx renders the sections in page order
    demo/            #demo: the form and the presets, the playlist check, and the stream it draws
    sections/        the hero, #use, #how, #limits and the footer, with their CSS
      samples/       the code #use shows: never run, typechecked except element.html
  wrangler.jsonc     the Cloudflare Worker that serves dist/: static assets only, no script
```

`pnpm --filter site run deploy` builds the site and uploads `dist/` as a Worker with static assets only (`site/wrangler.jsonc`). It needs `npx wrangler login` once, or a `CLOUDFLARE_API_TOKEN`.
