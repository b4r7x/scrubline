# Testing

```
pnpm test            unit tests, once
pnpm exec vitest     unit tests in watch mode, rerun on every save
pnpm e2e             Playwright in Chromium, starts the dev server on port 5180 by itself
pnpm typecheck
```

## What a test checks

What the library returns or draws. Not how it gets there: no asserts on internal state, private helpers or call counts. If a refactor that keeps the behavior breaks the test, the test is wrong.

Don't re-test other people's code. hls.js parses playlists, Mediabunny demuxes, the browser decodes. We test what we do with their output.

One behavior, one test. Two tests that would fail for the same reason get merged.

Mock only what's outside the process: the network or the clock. Our own modules are imported as they are.

## Unit first

Every change in `src/` starts with a unit test next to the file it tests. They run in Node with Vitest, which only looks at `src/**/*.test.ts`. If Node can't run the code at all, as with `decode.ts` (no WebCodecs in Node), the e2e spec is the first test.

## e2e only when it needs a browser

A feature gets an e2e test when Node can't run it: WebCodecs, workers, real fetches of HLS segments. The spec goes in `e2e/` in a folder named after the feature, e.g. `e2e/audio/decode.spec.ts`.

The spec opens a page from the dev server, imports the module inside the browser with `page.evaluate`, calls it and checks what came back. It imports the package by name through `/@id/scrubline`, so the dev server resolves it the same way it resolves the playground's imports. `decode.spec.ts` shows how. It doesn't click through the playground or read its text. That would break on every layout change and mostly test hls.js again.

Drawing is checked with screenshots. `e2e/waveform/waveform.spec.ts` puts the waveform alone on an empty page, next to a `<video>` with no source (it keeps the `currentTime` it's given, so the playhead has a fixed place), and compares the canvas with `toHaveScreenshot()`. The factory, the custom element and the React component are all compared with the same PNG, `sine.png`, because they must draw the same thing. The reference PNGs are committed next to the spec. Playwright keeps a separate one per platform, since macOS and Linux render a few pixels differently. So far there's only the macOS one. When the look changes on purpose, refresh them with `pnpm e2e --update-snapshots`.

## Fixtures

Tests use the streams in `fixtures/sine/`, not the public ones. Both start from the same 6 s of a 440 Hz sine at amplitude 0.5, so the expected result is known up front. They aren't encoded the same, though. `separate` has its audio at 128k. `muxed` gets picked at its lowest variant, which carries 64k audio. So results from the two should be close, not equal: compare with a tolerance. The 64k one overshoots to a peak of 0.7, so `decode.spec.ts` checks the RMS (0.5 / √2) instead of the peak.

## The playground isn't tested

It's a tool for looking at streams, it doesn't ship, and when it breaks you see it the next time you open it.
