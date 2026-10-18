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

Every change in `src/` starts with a unit test next to the file: `source.test.ts` beside `source.ts`. They run in Node with Vitest, which only looks at `src/**/*.test.ts`.

## e2e only when it needs a browser

A feature gets an e2e test when Node can't run it: WebCodecs, workers, real fetches of HLS segments. The spec goes in `e2e/` in a folder named after the feature, e.g. `e2e/waveform/peaks.spec.ts`. There are none yet, so this section describes the plan. The first spec will show whether it holds.

The spec opens a page from the dev server, calls the library inside the browser with `page.evaluate`, and checks what came back. It doesn't click through the playground or read its text. That would break on every layout change and mostly test hls.js again.

Drawing is checked with screenshots. A component that draws (say, a waveform on a canvas) is rendered alone on an empty page and compared with `toHaveScreenshot()`. The reference PNGs are committed next to the spec. Playwright keeps a separate one per platform, since macOS and Linux render a few pixels differently. When the look changes on purpose, refresh them with `pnpm e2e --update-snapshots`.

## Fixtures

Tests use the streams in `fixtures/sine/`, not the public ones. Both start from the same 6 s of a 440 Hz sine at amplitude 0.5, so the expected result is known up front. They aren't encoded the same, though. `separate` has its audio at 128k. `muxed` gets picked at its lowest variant, which carries 64k audio. So results from the two should be close, not equal: compare with a tolerance.

## The playground isn't tested

It's a tool for looking at streams, it doesn't ship, and when it breaks you see it the next time you open it.
