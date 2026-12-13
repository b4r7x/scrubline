# Testing

```
pnpm test                          every test of the library and the bench once, in Node and in Chromium
pnpm exec vitest                   the same in watch mode, rerun on every save
pnpm exec vitest --project node    only the Node ones
pnpm typecheck
pnpm --filter site test            the site's tests
pnpm --filter site typecheck
```

## What a test checks

What the library returns or draws. Not how it gets there: no asserts on internal state, private helpers or call counts. If a refactor that keeps the behavior breaks the test, the test is wrong.

Don't re-test other people's code. Mediabunny demuxes, the browser decodes. We test what we do with their output.

One behavior, one test. Two tests that would fail for the same reason get merged.

Mock only what's outside the process: the network or the clock. Our own modules are imported as they are.

What a test calls is a module's exports, and that module doesn't have to be one the library exports. Logic with branches, like reading a playlist, goes in a plain function in a file of its own, apart from the code that fetches and decodes. Then Node tests it fast, case by case, as `playlist.test.ts` does. The browser tests check that the parts work together, without a test per branch. If a branch can't be tested without the network or a decoder, that's the sign to move it out.

## Node first, the browser when Node can't

Every change in `src/` starts with a test next to the file it tests. Vitest runs `*.test.ts` in Node and `*.browser.test.ts(x)` in Chromium, through Playwright. The React components' tests run a second time on React 18, the bottom of the peer range: the `react 18` project in `vite.config.ts` aliases `react` and `react-dom` to `react-18` and `react-dom-18`, and `src/react-18.browser.test.ts` fails if it doesn't. A test goes to the browser only when Node can't run the code: WebCodecs, `ErrorEvent`, `reportError`, the DOM, a canvas, real fetches of HLS segments. `decode.ts`, `create.ts`, `element.ts`, `react.tsx` and `peaks()` are tested there. `computePeaks` in `peaks.ts`, `columns.ts`, `bars.ts`, `appearance.ts`, `slider.ts` and `playlist.ts` are plain logic, so they stay in Node.

A browser test imports the module and calls it, like a Node test. It fetches the fixtures from `/sine/…`, which the test server serves from `fixtures/`. To serve a playlist changed, a test wraps `fetch` with `rewrite()` from `core/hls/rewrite.fixture.ts`, which puts it back when the test ends. To check what a call fetched, it reads `performance.getEntriesByType('resource')`, as `decode.browser.test.ts` does. A waveform given a worker fetches from it, which that list doesn't show. For that, `commands.recordFetches()` and `commands.recordedFetches(prefix)` in `vite.config.ts` list the paths Playwright saw the page fetch under `prefix` since `recordFetches()`, the worker included, with `prefix` cut off. Playwright can hand Node a request after a later `recordFetches()`, and a request the page sent before it can reach the network after it, so a test doesn't tell its fetches apart by time. It fetches its stream under a prefix no other test uses, `/own/<id>/`, which the test server serves from `fixtures/` as it is (or `/live/<id>/`, `/held/<id>/`), calls `recordFetches()` before its first fetch, and reads what the whole test fetched there: a second draw shows as paths fetched twice. `create.browser.test.ts` checks with them that a cached waveform fetches no segment twice and that a resize fetches nothing again, and with `commands.setDeviceScaleFactor()` that a waveform follows a zoom. The strip's `create.browser.test.ts` checks the same for a strip, but a strip's resize fetches its playlists and decodes again. Playwright's request events can also land after the read, so a test that expects a segment fetched again polls for it with `expect.poll`, and one that reads the whole list right after `load` takes a screenshot first, which round-trips Playwright.

The waveform tests run without a worker, except the one that keeps the page busy while it decodes, the one that takes a relative URL from the page's `<base>`, the one whose worker doesn't start, and the ones that check each layer passes the worker on. The sine and the live stream are drawn both ways and compared with the same screenshot, a live stream is destroyed both ways, and a stream decoded either way is drawn again on the page from the cache. `create.csp.browser.test.ts` forbids workers with a CSP meta tag, which can't be taken back, so it has a file of its own.

The waveform caches its peaks in IndexedDB, in `scrubline`, and the strip its canvases, in `scrubline-strips`. All the test files share them. Each `create.browser.test.ts` deletes only its own database before each test, so neither wipes the other's in the middle of a test. A test that has to decode should use a stream the other files don't draw, or for the strip a width they don't draw it at, or one of them could cache it while the test runs.

When nobody calls `preventDefault()` on an `error` event, the error is reported, and Vitest fails the run on any reported error. A test that wants the report adds its own `error` listener on `window` and removes it at the end.

Drawing is checked with screenshots. The tests of the waveform put it next to a `<video>` with no source (it keeps the `currentTime` it's given, so the playhead has a fixed place) and compare what it shows with `toMatchScreenshot('sine')`. The factory, the custom element and the React component are all compared with the same PNG, `screenshots/sine-chromium-darwin.png`, because they must draw the same thing. The same goes for `styled`, drawn with the appearance in `styled.fixture.ts`, which a waveform made 960 px wide also draws once its container is 640. `restyled` is what the factory draws after `setAppearance` changes part of `styled` and a CSS variable changes, and `playhead-css` is the element's line styled through `::part(playhead)`. `thumbnails` is the strip `createThumbnails` draws in 400 px of the separate fixture, made there or at 560 px and resized: frames at 0, 2.4 and 4.8 s, each printing its time. The PNGs are committed. There's one per platform, since macOS and Linux render a few pixels differently. So far there's only the macOS one. When the look changes on purpose, refresh them with `pnpm test --update`.

Seeking is tested the way a user does it. The test finds the waveform with `page.getByRole('slider', { name: 'Seek' })`, presses, drags and types on it with `userEvent` from `vitest/browser`, which goes through Playwright as real input, and then reads `media.currentTime`. The sine is about 6 s long and the container 640 px wide, so a press at x = 160 is a quarter of it.

## Fixtures

Tests use the streams in `fixtures/sine/`, not the public ones. All three start from the same 6 s of a 440 Hz sine at amplitude 0.5, so the expected result is known up front. They aren't encoded the same, though. `separate` has its audio at 128k. `muxed` gets picked at its lowest variant, which carries 64k audio. So results from the two should be close, not equal: compare with a tolerance. The 64k one overshoots to a peak of 0.7, so `decode.browser.test.ts` checks the RMS (0.5 / √2) instead of the peak. `heaac` is HE-AAC v2 in TS at 44.1 kHz, whose header gives the AAC core's 22050 Hz mono, so it checks that `audioInfo()` reads the decoded audio. Next to each master, `peaks.json` is what audiowaveform makes of the rendition the library decodes there, through ffmpeg to a 16-bit WAV, cut at the cheapest video's first frame, where `peaks()` starts too, at 480 samples per peak. `peaks.browser.test.ts` checks `peaks()` against it value by value, within two 16-bit steps: ffmpeg rounds each channel to 16 bits before audiowaveform averages them. Next to each master, `frames/` holds ffmpeg's frames of the cheapest video at the segment starts, named by their time and converted as Chromium converts untagged video (BT.709, chroma not interpolated). `thumbnails.browser.test.ts` checks each frame `thumbnails()` takes against them, within 64 of 255 per channel: the right frame is 12–13 off, its neighbours 249 or more.

`fixtures/live.ts` serves any fixture as a live stream, for the browser tests of the root and the site. `/live/<id>/<path>` is `fixtures/<path>` as if it had gone live at the id's first request: each media playlist lists the segments that have started since, and `#EXT-X-ENDLIST` once it lists them all. An id starting with `s` stays at its first segment for good, a stream that's still live and never changes. One starting with `w` lists only its last 2 segments, with `EXT-X-MEDIA-SEQUENCE` moved to match. That's a shorter window than RFC 8216 allows (3 target durations), on purpose: the 3-segment fixtures would never slide otherwise. Each test takes a fresh id, since the clock starts at an id's first request. No test checks a time: Mediabunny reloads a playlist once per target duration, so when a stream ends moves by a reload. A test that waits for a stream to end takes 4–8 s and gets a 20 s timeout.

`fixtures/held.ts` holds a stream for the worker test. `/held/<id>/<path>` is `fixtures/<path>`, served once `/held/<id>/release` has been asked for, and the release is answered with the second segment asked for after it, or with nothing after 10 s. Mediabunny reads the first segment alone and asks for the next only as the decode goes on, so a worker that waits on the page after its first batch never gets there. The test waits until the worker has asked for the playlist, then parks the page's thread in a synchronous request for the release. A segment asked for while the page runs nothing came from another thread, so the verdict needs no clock.

`/joined/<folder>/<file>,<file>,…`, in `vite.config.ts`, is those files of `fixtures/<folder>` as one file, from a server that ignores `Range`: every request gets 200 and all of it. Apple keeps each rendition in one file and lists its init and segments as byte ranges of it, and its CDN has answered a ranged request with the whole file. `prefetch.browser.test.ts` lists the separate fixture's audio as byte ranges of one such file, and serves the muxed I-frames' `all.ts` as one.

## The playground isn't tested

It's a tool for looking at streams, it doesn't ship, and when it breaks you see it the next time you open it.

## The site

`pnpm --filter site test` runs the site's Node tests of its plain logic, and browser tests of the demo and of the code tabs (`sections/code.tsx`). The site's browser project serves `fixtures/` the way the root's does, live ones through `live.ts` too, and lets the page read and write the clipboard. `check.test.ts` stubs `fetch` for a fetch that fails, a body that breaks off and one that never ends. The code samples in `src/sections/samples/` aren't run. `pnpm --filter site typecheck` checks `functions.ts`, `sprite.ts` and `worker.ts`, the root's `pnpm typecheck` checks `react.tsx`, and nothing typechecks `element.html`. `samples.test.ts` checks that the README has each of them as a whole code block, byte for byte. The rest of the page is copy and wiring, and it isn't tested.
