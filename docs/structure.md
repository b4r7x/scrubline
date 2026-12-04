# Structure

```
src/                 the library
  index.ts           what `scrubline` exports: audioInfo, decodeAudio, peaks, columns, createWaveform, thumbnails, sprite, vtt, createThumbnails
  element.ts         scrubline/element: imports the two element files, which define <scrubline-waveform> and <scrubline-thumbnails>
  element.browser.test.ts
  react.ts           scrubline/react: Waveform and Thumbnails, with WaveformProps and ThumbnailsProps
  react.browser.test.ts
  react-18.browser.test.ts  that the React tests' second run is on React 18
  core/              shared by waveform and thumbnails
    audio/
      decode.ts      decodeAudio(url): picks the audio track, yields decoded PCM chunks from 0; on a live stream it keeps yielding as the playlist grows, until it ends
                     audioInfo(url): that track's duration from the playlists (on a live stream, what they list so far), sample rate and channels from its first decoded sample
                     openAudio(url): the duration (a function: on a live stream, what its playlist lists by then) and the chunks from one read of the playlists, with those playlists as the
                     version of a VOD, for the waveform
      decode.browser.test.ts
      trim.ts        trim(chunk): the chunk without its frames before 0, the AAC priming
      trim.test.ts
      types.ts       AudioChunk, AudioInfo
    hls/
      playlist.ts    readPlaylist(text, base): what a playlist lists (a master's I-frame playlists too), its init segments apart, each segment's duration and the media sequence of the first, and whether it's live or in byte ranges, for playlists.ts
      playlist.test.ts
      iframes.ts     readIFrames(text, base): an I-frame playlist with each I-frame, and an init in a byte range, at a URI of its own, and the ranges to fetch for it: on TS its file's head (the bytes before the file's first I-frame), then its own; snap(starts, time): the time to ask for on an I-frame track, the start of its I-frame, 4 ms in; fetchAhead(playlist, times): what each asked I-frame fetches along with it, the next 16 asked, on TS each with the one after it
      iframes.test.ts
      iframes.fixture.ts  withIFrames(): the muxed and separate masters list a cheaper I-frame playlist too, muxed's over its three segments served as one file, the last I-frame 1.96 s so its duration isn't the full video's, shared by the browser tests
      playlists.ts   playlists(ahead): what the playlists read so far say, for prefetch.ts: which URLs are playlists (what a master lists, and each media playlist read),
                     what each VOD segment after the first and each asked I-frame fetches ahead and that its inits are fetched whole, the byte ranges of each I-frame, where each segment listed starts, by media sequence across a live playlist's reloads, the starts of the last full media playlist read, the times to ask for on the I-frame playlist read (snap), and the version of a VOD, none once one is live. read() gives the text Mediabunny reads: an I-frame playlist's copy from iframes.ts
      playlists.test.ts
      prefetch.ts    the source decode.ts reads through: fetches a VOD's segments 4 ahead (or as many as asked), from the second on, the next 16 I-frames asked, its inits whole and each I-frame by its byte ranges, joined, and keeps the playlists it read, the segment starts and the times to ask for on an I-frame track
      prefetch.browser.test.ts  the fixtures' I-frame playlists decode: TS with its file's tables, mid-file I-frames too, fMP4 with its init by its range, and each time asked gives the I-frame at or before it; the next ones asked are fetched while the first loads
      input.ts       hlsInput(source): the Input every decode.ts opens, on the stream's own clock from 0 even when its playlists carry a date
    video/
      decode.ts      openVideo(url, ahead): the cheapest full video's duration and segment starts (a getter: on a live stream, what the playlists list by then), read from its playlists; then frames(times, width): the frames at or before those times, as ImageBitmaps, from the cheapest I-frame playlist when the master lists one, no two times fall on one I-frame and the stream isn't live, else from the full video, as often as asked until close() ends the read, and durations(): the full video's longer duration each time a live playlist lists more, until it ends, with the playlists as the version of a VOD
      decode.browser.test.ts
      types.ts       Thumbnail
    idb/
      request.ts     request(database, store, mode, call): one IndexedDB request, the database opened for it (created with its one store) and closed after
  waveform/
    data/            what `scrubline` exports that only computes and draws nothing; tested in Node, `peaks()` in Chromium
      peaks.ts       peaks(url, samplesPerPeak): min/max pairs as audiowaveform makes them, in batches with the sample rate; on a live stream it keeps yielding as the playlist grows, until it ends
      peaks.test.ts
      peaks.browser.test.ts  peaks() on both fixtures against audiowaveform's peaks.json
      columns.ts     columns(pairs, secondsPerPeak, duration, width): one min/max per pixel column
      columns.test.ts
    load/            decodes, computes and caches the peaks, on the page's thread or in the worker
      load.ts        loadPeaks(url, samplesPerPeak, signal): yields the duration, the batches (on a live stream, each followed by the duration its playlist lists by then) and done or the error, for create.ts or worker.ts, and closes the read when signal aborts;
                     takes the peaks from cache.ts instead when the version matches
      load.browser.test.ts
      worker.ts      the worker (`scrubline/worker`): posts what loadPeaks yields, off the page's thread
      cache.ts       the peaks of a VOD in IndexedDB, one entry per URL and samplesPerPeak, with the version they were computed from
    draw/            createWaveform and what it's made of
      create.ts      createWaveform({ container, media, url, appearance, readOnly, worker }): a canvas that fills in while load.ts decodes, on the page
                     or in the worker given, and is drawn again when the container's width changes,
                     the played part and the playhead over it,
                     a slider that seeks the media; an EventTarget that fires load, error or seek, setAppearance(), readOnly and destroy(),
                     which stops the read, on the page by aborting loadPeaks's signal and in a worker by terminating it
      create.browser.test.ts
      create.csp.browser.test.ts  draws where the page may not start workers, in a file of its own
      bars.ts        bars(columns, appearance): where each bar goes on the canvas, for align, minHeight, normalize and gain
      bars.test.ts
      appearance.ts  withDefaults(appearance): the appearance with every option left out set to its default
      appearance.test.ts
      slider.ts      keyTime(key, time, duration), seekTime(time, duration), valueText(time, duration): the time a key seeks to,
                     a seek kept inside the stream, and "1:05 of 10:34"
      slider.test.ts
      styled.fixture.ts  the appearance the styled screenshot is drawn with, shared by the browser tests
    element/         the custom element, <scrubline-waveform>
      element.ts     <scrubline-waveform src for readonly>: createWaveform as a custom element in a shadow root,
                     drawn again when src, for or its worker property changes, restyled through its appearance property or setAppearance(),
                     with load and error events like <img>, and seek
      element.browser.test.ts
      element.upgrade.browser.test.ts  src, for, appearance and worker set before the element is defined, in a file of its own
    react/           the React component, <Waveform>
      react.tsx      <Waveform url media appearance readOnly worker onLoad onError onSeek>: createWaveform as a React component
      react.browser.test.tsx
    types.ts         PeakBatch, WaveformAppearance and FullAppearance with Paint and Gradient, WaveformOptions, Waveform and its events with SeekEvent, WaveformProps
  thumbnails/
    data/            what `scrubline` exports for the thumbnails; tested in Node, `thumbnails()` in Chromium
      thumbnails.ts  thumbnails(url, { width, interval }): the frames of the I-frame playlist, else of the lowest video, as ImageBitmaps, one per segment or every interval; on a live stream it keeps yielding as the playlist grows, until it ends
      thumbnails.browser.test.ts
      sprite.ts      sprite(count, width, height, columns): the sheet's size and each frame's place on it
      sprite.test.ts
      vtt.ts         vtt(times, duration, url, tiles): the WebVTT thumbnail track, a cue per frame pointing at its tile with #xywh=
      vtt.test.ts
      times.ts       times(starts, duration, interval): when thumbnails() takes its frames, the segment starts or one every interval
      times.test.ts
    draw/            the strip, on a canvas; tested in Chromium against a screenshot
      create.ts      createThumbnails({ container, url }): as many 160 px frames as the container's width takes, each the moment at its left edge (the I-frame at or before it when there are I-frames), fetching only the segments or I-frames they're in; a VOD drawn before at the same width comes from cache.ts after its playlists; a live stream's strip is drawn again each time its playlist lists more, with load when it ends; drawn again at a new width once it settles, with load again; and destroy() closes the read
      create.browser.test.ts
      cache.ts       the strip of a VOD in IndexedDB (scrubline-strips), a PNG per URL and width, with the version it was drawn from
    element/         the custom element, <scrubline-thumbnails>
      element.ts     <scrubline-thumbnails src>: createThumbnails as a custom element in a shadow root, drawn again when src changes, with load and error events like <img>
      element.browser.test.ts
      element.upgrade.browser.test.ts  src set before the element is defined, in a file of its own
    react/           the React component, <Thumbnails>
      react.tsx      <Thumbnails url onLoad onError>: createThumbnails as a React component
      react.browser.test.tsx
    types.ts         Tile, Sprite, ThumbnailOptions, ThumbnailsOptions, Thumbnails and its events, ThumbnailsProps
playground/          dev page: hls.js player + the waveform of its audio; its own package
site/                the project page: Solid, its own package; pnpm --filter site dev serves it
fixtures/            small HLS streams made by ffmpeg, served at / by the playground and the browser tests
  generate.sh        rebuilds them with ffmpeg and audiowaveform (pnpm fixtures)
  live.ts            serves /live/<id>/<path>: a fixture as a live stream from the id's first request, for the root's browser tests
  held.ts            serves /held/<id>/<path> once /held/<id>/release is asked for, and answers the release with the second segment asked for: the worker test's latch
  sine/separate/     like the Shaka stream: fMP4, 3 video variants + one audio rendition
  sine/muxed/        like the Mux stream: TS, 3 variants with muxed audio
  sine/heaac/        HE-AAC v2 audio in TS at 44.1 kHz, whose header says 22050 Hz mono
  sine/*/peaks.json  audiowaveform's peaks of the audio the library decodes in that stream
  sine/*/frames/     ffmpeg's frames of the cheapest video at its segment starts, what thumbnails() takes there
screenshots/         the pictures the drawing tests compare against: sine (the defaults), styled, restyled, playhead-css, and thumbnails (the strip)
bench/               times peaks() and thumbnails() in Chromium on the streams in streams.json (pnpm bench [part of a label])
  run.ts             starts Vite and Chromium, runs the peaks page and then the thumbnails page for each stream 5 times at each of three network speeds (unlimited, 100 and 20 Mbps),
                     each in a fresh context, prints the median and range of the times and long tasks,
                     and of the bytes and requests per kind; then times ffprobe + ffmpeg + audiowaveform 5 times on the rendition peaks() decodes,
                     counts what ffprobe (on the cheapest video) and ffmpeg fetched and how far audiowaveform's peaks are from the browser's;
                     then times the ffmpeg sprite 5 times on the cheapest video and counts the frames ffmpeg kept and what it fetched;
                     Node runs it as is, with its types stripped
  index.html         the page run.ts opens, with page.ts: peaks(url, 480) on ?url=,
                     the times, the long tasks' total, the audio's length and the peaks in window.result
  page.ts
  thumbnails.html    the same for thumbnails(url): the times, the long tasks' total and the frame count in window.result
  thumbnails.ts
  stats.ts           summary(values): the median, min and max
  stats.test.ts
  kind.ts            kind(url): playlists, init or segments, by the file's name
  kind.test.ts
  opened.ts          opened(log): the URLs ffmpeg's log says it opened, for the backend's bytes and requests
  opened.test.ts
  difference.ts      difference(browser, backend): how far the browser's peaks are from audiowaveform's, in 16-bit steps
  difference.test.ts
  report.ts          report(run): the docs page of a full run, a row per stream and network, with time and bytes per minute of audio,
                     a row per stream and network for thumbnails(), a row per stream for ffmpeg + audiowaveform and a row per stream for the ffmpeg sprite
  report.test.ts
  results/           one JSON file per full run (pnpm bench with no argument), named <date>-<commit>: what ran it and every line;
                     the same run writes docs/benchmarks.md from it with report.ts
docs/
  benchmarks.md      what peaks(), thumbnails(), ffmpeg + audiowaveform and the ffmpeg sprite cost on the streams in streams.json, written by a full pnpm bench
  appearance.md      the appearance options, their defaults and the CSS variables
  worker.md          when to plug in the worker and how to start it with each bundler
streams.json         test streams (label, URL, the rendition peaks() decodes and the cheapest video playlist, where the bench's ffmpeg cuts and the one its sprite is made from): the two public ones and the two fixtures
package.json         the scrubline package; `exports` has `scrubline`, `scrubline/element`, `scrubline/react` and `scrubline/worker`
pnpm-workspace.yaml  the root package + playground/ + site/
```

The `scrubline/waveform` and `scrubline/thumbnails` entry points don't exist yet.

The waveform comes in layers, and each one is public. In `src/waveform/` each layer has a folder: `data/`, `load/` for decoding and caching on the page or in the worker, `draw/`, `element/` and `react/`, with the types they share in `types.ts`. `audioInfo`, `peaks` and `columns` only compute, so you can draw the data your own way. `createWaveform` puts them together on a canvas. The custom element and the React component wrap `createWaveform`: they make a new one whenever `src`/`url` or the media changes, hand a new appearance to `setAppearance` and a new `readOnly` to `readOnly`, and pass on its `load`, `error` and `seek` events, the React component as `onLoad`, `onError` and `onSeek`.

`load` comes once the whole stream is drawn (on a live stream, once its playlist ends), `error` when it can't be decoded. A VOD drawn before is drawn again from IndexedDB, after fetching only its playlists. If they changed, it's decoded again. Live streams aren't cached. Unless a listener calls `preventDefault()`, the error is also reported like an uncaught one. React's `onError` takes it instead of the report.

The strip is cached the same way, a PNG per URL and width in a database of its own, scrubline-strips.

The waveform is a `role="slider"` named "Seek". A press seeks the media to that spot, a drag keeps seeking while it moves, and the arrow keys step 5 s back or forward, Home and End go to the ends. Each one fires a cancelable `seek` with the `time` first, and the waveform sets `media.currentTime` only if no listener calls `preventDefault()`. That's for a player with its own seek API, or analytics. React's `onSeek` takes the seek, so the media isn't touched. `aria-valuetext` says where the media is, as "1:05 of 10:34". `readOnly` (the `readonly` attribute on the element) turns all of it off: the playhead still moves, but it's no slider, no Tab stop, and a touch scrolls the page again. Setting it doesn't decode again. `destroy()` stops the decode and removes what it appended, and no event comes after it. The element draws once `src` and `for` are both set. It looks the media element up by id at that moment, in its own document or shadow root, so the `<video>` has to be there by then. A `for` that doesn't name a `<video>` or `<audio>` throws. In React, `media` can be null until the ref is set, and the component waits for it.

The custom element and React have their own entry points. Defining the elements is a side effect, and `sideEffects` in `package.json` names only the element files and `worker.ts`, so an app that imports just `scrubline` gets no element. Nor does it pull in React, which is an optional peer dependency. A Vite build of an app that imports only `peaks` has none of the drawing code in it.

The worker is an entry point too, `scrubline/worker`, which the app starts itself and hands to the waveform as `worker`. The library never starts one on its own, so it needs nothing from the bundler. Without it, `create.ts` loads `load.ts` with `import()`, and with it that chunk, Mediabunny included, is never fetched. More in [worker.md](worker.md).

## How we keep it

Group files by folder instead of prefixing their names. It's `core/audio/decode.ts`, not `core/audio-decode.ts`, so we don't end up with a pile of `audio-*` files. The folder already says it's audio.

Tests sit next to the file they test, in Node or in the browser. The rest is in [testing.md](testing.md).

The playground is a separate package in the pnpm workspace. It depends on `scrubline` (`workspace:*`) and imports it by name, `import { decodeAudio } from 'scrubline'`, like an app that installed it. It never reaches into `src/` by path, and `src/` never imports the playground. That also keeps `hls.js` in the playground's dependencies: the library doesn't use it.

`exports` in the root `package.json` points straight at the TypeScript source, so a save shows up in the playground without a build. That's fine for the workspace but can't be published as is. A build into `dist/` comes when we publish.

Fixtures are committed, not built on install. `generate.sh` produces the same bytes every run, so rerunning it doesn't show up in git. All three fixtures carry the same 6 s of a 440 Hz sine at amplitude 0.5, so a test knows what the audio should be.

Only `src/core/audio/`, `src/core/hls/` and `src/core/video/` import Mediabunny. That way we can swap it for our own demuxer later without changing the API.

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
    peaks/
      attach.ts          peaks from scrubline on a press, on the page's thread: time to the first batch and to the last, the pair count, min and max
    waveform/
      attach.ts          createWaveform from scrubline under the player, following its playback, with a select of appearance presets,
                         a checkbox for the worker from scrubline/worker and a button that clears the cache, to time both ways
    thumbnails/
      attach.ts          createThumbnails from scrubline under the waveform, as wide as the player, with the time it took to draw and a button that clears its cache
```

### Rules

A feature is one panel. Its `attach.ts` exports `attachX(url, root)`, plus the `<video>` if the panel follows playback, as the waveform does, or lines up under the player, as the thumbnails do. That function builds the panel's DOM and keeps its state in a closure. A setting that should outlast a new URL, like the waveform's "Decode in a worker", is the exception: it sits at module level, with a comment that says why. Loading a new URL destroys the old `Hls`, clears `#panels` and attaches everything again, so there's no reset code. A panel that keeps working after it's drawn returns something `main.ts` can destroy on the next load, the way the waveform returns a function that destroys its `Waveform`.

A feature only gets the folders it needs: `components/` for DOM, `utils/` for plain logic, `types.ts` for its types.

Imports go one way: shared (`scrubline`, `streams.json`, and `components/` or `lib/` once something is shared) → `features/` → `app/`. Features never import each other. If two of them need the same thing, it moves to shared.

No barrel `index.ts` files. Import the file itself.

Want a new panel? Add `features/<name>/` and one `attach<Name>(url, panels)` line in `app/main.ts`.

These rules aren't enforced by a linter yet, only by review.

## Site

The project page: one page in Solid. Like the playground, it's a package in the workspace that imports `scrubline` by name, never `src/` by path. Its code never imports `scrubline/react`, whose TSX would be checked against Solid's JSX. The React sample in `src/sections/samples/` is only shown, so the site's tsconfig leaves it out and the root's tsconfig checks it. `base: './'` lets the build sit at any path.

```
site/
  package.json           depends on scrubline, solid-js and hls.js; the two fonts are Fontsource packages
  index.html             the head and #root
  public/
    _headers             a year's cache for assets/, whose file names carry a hash
    favicon.svg          the tab icon: five amber bars on the page's dark colour
  tsconfig.json          Solid's JSX over src/ and vite.config.ts, without the React sample
  vite.config.ts         the Solid plugin; a Node project, and a browser project that serves fixtures/ like the root's and allows the clipboard
  wrangler.jsonc         the Cloudflare Worker that serves dist/: static assets only, no script
  src/
    main.tsx             renders the sections in page order
    base.css             the colours, the fonts, the base type, the waveform's colours and .bracket, the bracketed link style
    elements.d.ts        the two custom elements in Solid's JSX: for goes through attr:, the worker through prop:
    links.ts             the repository's URL, which the hero and the footer link
    demo/
      demo.tsx           #demo: the form, the presets and Copy link, or one line where there's no WebCodecs, another on a plain http:// page off localhost; the chosen URL goes into ?src=, its playlist is checked, and a playlist it can draw gets a fresh <Stream>
      demo.browser.test.tsx
      demo.css           the deck: the form, the presets and Copy link beside the player, the waveform and the strip under them
      stream.tsx         one stream: the hls.js <video>, the waveform following it from a worker, the strip, and a status under each, marked when it's an error
      presets.ts         the four public streams, three recordings and a live one: label, note, URL
      permalink.ts       link(src): ?src= with / and : left readable
      permalink.test.ts
      playlist.ts        verdict(url, status, text): the problem a fetched playlist gives, or undefined
      playlist.test.ts
      check.ts           check(url): reads the start of the playlist; the problem, or undefined for one it can draw
      check.test.ts
    sections/
      hero.tsx           the <header>: what scrubline does, Try it and GitHub
      code.tsx           #use: the four samples, imported ?raw, in <pre><code>
      how.tsx            #how: the four steps from a playlist to a waveform and a strip, and the costs table
      limits.tsx         #limits: what the library doesn't do
      footer.tsx         the <footer>: the license, the source, Mediabunny and hls.js
      sections.css       the hero, the sections' two columns and ruler, the code blocks, the lists, the costs table and the footer
      samples/           the code #use shows: never run, typechecked except element.html
        element.html     the custom elements
        functions.ts     createWaveform, createThumbnails, peaks() and thumbnails()
        react.tsx        <Waveform> and <Thumbnails>; checked by the root's tsc (react-jsx), left out of the site's
        worker.ts        the waveform handed scrubline/worker
```
