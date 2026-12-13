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
    density.ts       follows a change of the screen's pixel density, for both canvases
    events.ts        the typed addEventListener of both, and dispatchError, which reports an error nobody handles
  waveform/
    data/            peaks() and columns(): they only compute
    load/            decodes and caches the peaks, on the page or in the worker (`scrubline/worker`)
    draw/            createWaveform: the canvas, the playhead and the slider
    element/         <scrubline-waveform>
    react/           <Waveform>
    types.ts         the types the layers share, the props included
  thumbnails/
    data/            thumbnails(), videoInfo(), sprite() and vtt(): they only compute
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
    muxed/           like the Mux stream: TS, 3 variants with muxed audio, the lowest not listed first
    heaac/           HE-AAC v2 audio in TS at 44.1 kHz, whose header says 22050 Hz mono
screenshots/         the pictures the drawing tests compare against
bench/               times peaks() and thumbnails() in Chromium against ffmpeg (pnpm bench [part of a label])
  results/           one JSON per full run, which also writes docs/benchmarks.md; keep only the one that page cites (earlier runs are in git history)
docs/                the pages the README links to, and releasing.md, how a version goes to npm
streams.json         test streams for the playground and the bench: the two public ones and the two fixtures
package.json         the scrubline package; `exports` has `scrubline`, `scrubline/element`, `scrubline/react` and `scrubline/worker`
pnpm-workspace.yaml  the root package + playground/ + site/
tsconfig.build.json  what `pnpm build` compiles into dist/, the files the package ships
check-dist.ts        run by pnpm build: fails if a bundler would drop the elements or the worker from dist/, or react.js lost 'use client'
.github/dependabot.yml  weekly pull requests that move each action's pinned commit to its newest release, when that release is 7 days old
.github/workflows/
  ci.yml             on every push to main and pull request, the typecheck, tests and build of the package and the site, on macOS
  release.yml        publishes the tarball pnpm pack makes to npm, started by hand from main
```

Each feature has a folder per layer, and each layer is public. `data/` only computes. `draw/` puts it on a canvas with a factory, `createWaveform` or `createThumbnails`, and `element/` and `react/` wrap that factory and pass on its events.

`scrubline/element` and `scrubline/react` are entry points of their own. `sideEffects` in `package.json` names exactly the files with top-level effects, the element files and `worker.ts`, in `src/` for the workspace and in `dist/` for the published package, so an app that imports just `scrubline` defines no element. Nor does it pull in React. A Vite build of an app that imports only `peaks` has none of the drawing code in it.

The worker is an entry point too, `scrubline/worker`, which the app starts itself. The library never starts one, so it needs nothing from the bundler. Without it, `create.ts` loads `load.ts` with `import()`, and with it that chunk, Mediabunny included, is never fetched. More in [worker.md](worker.md).

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/decode.ts`, not `core/audio-decode.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Tests sit next to the file they test, in Node or in the browser. The rest is in [testing.md](testing.md).

Imports run one way: the entry files, then `waveform/` and `thumbnails/`, then `core/`. Nothing imports back up.

The two features don't import each other.

Relative imports in `src/`, tests included, carry their file extension: `from './decode.ts'`, not `from './decode'`. tsc copies a specifier as it's written, and Node and webpack don't add a missing extension to a built file's import.

Only `src/core/audio/`, `src/core/hls/` and `src/core/video/` import Mediabunny. That way we can swap it for our own demuxer later without changing the API.

The playground and the site are packages of their own in the pnpm workspace. They depend on `scrubline` (`workspace:*`) and import it by name, `import { decodeAudio } from 'scrubline'`, like an app that installed it. They never reach into `src/` by path, and `src/` never imports them. That also keeps `hls.js` in their dependencies: the library doesn't use it.

`exports` in the root `package.json` points straight at the TypeScript source, so a save shows up in the playground without a build. The published package ships `dist/` instead. `pnpm build` compiles the four entry files and everything they import with `tsconfig.build.json`: one `.js` and one `.d.ts` per source file, no sourcemaps. That config resolves imports as `nodenext`, so a relative import without its extension fails the build. The build then runs `check-dist.ts`, which bundles `scrubline/element` and `scrubline/worker` from `dist/` with Vite and fails if the bundle loses the elements or the worker, as it does when `sideEffects` misses a file, or if `dist/react.js` no longer starts with `'use client'`. `prepack` runs the build, so `pnpm pack` and `pnpm publish` never ship a stale `dist/`. In the tarball, pnpm swaps `exports` for `publishConfig.exports`, which points at `dist/`, and `files` keeps out everything but `dist/`, the README, LICENSE and `package.json`. `release.yml` publishes that tarball, as [releasing.md](releasing.md) describes.

Fixtures are committed, not built on install. `generate.sh` produces the same bytes every run, so rerunning it doesn't show up in git. All three fixtures carry the same 6 s of a 440 Hz sine at amplitude 0.5, so a test knows what the audio should be.

## Playground

`pnpm dev` serves it. One flat folder: `main.ts`, the URL form in `url-form.ts`, and a file per panel. A panel exports `attachX(url, panels)`, plus the `<video>` if it follows playback or lines up under the player. That function builds the panel's DOM and keeps its state in a closure. A setting that should outlast a new URL, like the waveform's "Decode in a worker", sits at module level with a comment that says why. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code. A panel that keeps working after it's drawn returns what `main.ts` destroys on the next load, the way the waveform returns a function that destroys its `Waveform`.

Panels never import each other, and there are no barrel files. A new panel is a file plus one `attach<Name>(url, panels)` line in `main.ts`.

## Site

The project page: one page in Solid. Its code never imports `scrubline/react`, whose TSX would be checked against Solid's JSX. The React sample in `src/sections/samples/` is only shown, so the site's tsconfig leaves it out and the root's tsconfig checks it. `base: './'` lets the build sit at any path. `404.html` is the exception: Cloudflare serves it at whatever path a browser opens that matches no file, so its `<base href="/">` resolves the build's relative links from the root, and it only works with the site at the root. It links no CSS of its own, so the dev server shows it unstyled; with `cssCodeSplit: false` the build links the site's one stylesheet into both pages.

```
site/
  404.html           the page a browser gets at a path that matches no file: the hero and a link home, no script
  not-found.ts       the Worker's script, for any other request that matches no file: a 404 with no-store
  public/            copied into the build as is
    _headers         a year's cache for assets/, whose file names carry a hash; on everything served from dist/ nosniff, COOP same-origin, a CSP that allows no plugins, no framing and no base or form target off the site, and no camera, microphone or geolocation
  src/               main.tsx renders the sections in page order
    demo/            #demo: the form and the presets, the playlist check, the stream it draws, and #use from sections/ beside its player
    sections/        the hero, #use, #how, #limits and the footer, with their CSS
      samples/       the code #use shows: never run, typechecked except element.html
  wrangler.jsonc     the Cloudflare Worker: serves dist/, 404.html with status 404 for a page that matches no file, and runs not-found.ts for any other miss
```

`pnpm --filter site run deploy` builds the site and uploads `dist/` and `not-found.ts` as a Worker (`site/wrangler.jsonc`); without `run`, pnpm runs its own `deploy` command instead. Cloudflare runs the script for a request that matches no file unless the request carries `Sec-Fetch-Mode: navigate`, which every current browser sends when it opens a page. So a fetch, a script or curl without that header gets the script's 404 with `no-store`, even at a page's path. Served from `dist/`, a miss under `assets/` would get the year's cache `_headers` gives that folder, so a browser that missed a file for a moment, while a deploy spread or after a rollback, could keep the 404 for a year. Wrangler is a dev dependency of `site`, so its version comes from the lockfile. Log in once with `pnpm --filter site exec wrangler login`, or set `CLOUDFLARE_API_TOKEN`.
