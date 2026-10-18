# Structure

```
src/                 the library
  core/              shared by waveform and thumbnails
    audio/
      decode.ts      decodeAudio(url): picks the audio track, yields decoded PCM chunks
playground/          dev page: hls.js player + numbers from the decoded audio; its own package
e2e/                 Playwright tests of the library in Chromium (pnpm e2e), one folder per feature
  audio/decode.spec.ts
fixtures/            small HLS streams made by ffmpeg, served by the playground at /
  generate.sh        rebuilds them (pnpm fixtures)
  sine/separate/     like the Shaka stream: fMP4, 3 video variants + one audio rendition
  sine/muxed/        like the Mux stream: TS, 3 variants with muxed audio
docs/
streams.json         test streams (label + URL): the two public ones and the two fixtures
package.json         the scrubline package; `exports` points at src/
pnpm-workspace.yaml  the root package + playground/
```

`src/waveform/` and `src/thumbnails/` don't exist yet. Same for the `scrubline/waveform` and `scrubline/thumbnails` entry points.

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
      attach.ts          decodeAudio from scrubline → duration, sample rate, channels, peak
```

### Rules

A feature is one panel. Its `attach.ts` exports `attachX(url, root)`. That function builds the panel's DOM and keeps its state in a closure. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code. A panel that's still working on the old URL stops once it sees it's no longer in the page.

A feature only gets the folders it needs: `components/` for DOM, `utils/` for plain logic, `types.ts` for its types.

Imports go one way: shared (`scrubline`, `streams.json`, and `components/` or `lib/` once something is shared) → `features/` → `app/`. Features never import each other. If two of them need the same thing, it moves to shared.

No barrel `index.ts` files. Import the file itself.

Want a new panel, say the waveform? Add `features/waveform/` and one `attachWaveform(url, panels)` line in `app/main.ts`.

These rules aren't enforced by a linter yet, only by review.
