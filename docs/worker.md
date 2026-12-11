# Worker

The waveform decodes the audio and computes its peaks on the page's thread, unless you give it a worker. The worker ships as its own entry point, `scrubline/worker`. You start it with your bundler and hand the waveform a function that makes one:

```ts
createWaveform({ container, media, url, worker: () => new ScrublineWorker() });

element.worker = () => new ScrublineWorker();

<Waveform url={url} media={video} worker={() => new ScrublineWorker()} />
```

The waveform calls that function once and terminates the worker on `load`, on `error` or in `destroy()`. Events, the IndexedDB cache and the drawing are the same either way, and so is the cache key, so peaks computed in one way are read by the other. The element draws again when you set `worker`. React takes it only when it creates the waveform, so an inline function doesn't recreate it on every render.

## What it costs without one

Measured on an M4 with a 6 min stream, before the cache existed:

| | On the page | In a worker |
|---|---|---|
| Firefox, first load | 8.6 s | 4.7 s |
| Firefox, second load in the same tab | 57 s | 3.7 s |
| Longest the page froze (Firefox) | 88–125 ms | 9–44 ms |

Chromium and WebKit took about the same either way. Today a VOD drawn before comes back from IndexedDB in about 0.1 s whichever way you pick, so the cost only shows on the first draw, after a playlist changes, on live streams, and where storage is blocked. If your users are on Firefox or on slow phones, plug the worker in.

The playground has a checkbox for it and a button that clears the cache, so you can time both on your own streams.

## Starting it

Only the Vite recipe is checked here, in the playground. The others follow what each bundler documents for workers.

**Vite**

```ts
import ScrublineWorker from 'scrubline/worker?worker';
```

If dependency pre-bundling gets in the way ([vite#15359](https://github.com/vitejs/vite/issues/15359)), use the wrapper file below with `new URL`.

**webpack 5**

```ts
worker: () => new Worker(new URL('scrubline/worker', import.meta.url), { type: 'module' })
```

webpack resolves a bare name in `new URL()` as a package and builds it as a worker.

**Next.js, with webpack or Turbopack, and anything else that understands `new URL(…, import.meta.url)`**

A file of your own, say `scrubline-worker.ts`, with one line:

```ts
import 'scrubline/worker';
```

and a relative URL to it:

```ts
worker: () => new Worker(new URL('./scrubline-worker.ts', import.meta.url), { type: 'module' })
```

That's the pattern of Next's `with-web-worker` example. Next's docs don't cover a worker that comes from a package.

**esbuild**

esbuild doesn't bundle workers from `new URL()` ([esbuild#312](https://github.com/evanw/esbuild/issues/312)). Build that same `scrubline-worker.ts` as a second entry point and start it by its path:

```ts
worker: () => new Worker('/scrubline-worker.js', { type: 'module' })
```

## Content Security Policy

A worker needs `worker-src 'self'`. Without `worker-src` the browser goes by `child-src`, then `script-src`, then `default-src`. If it can't start, the waveform fires `error` with "The waveform's worker didn't start". Without the option no worker is started, so the waveform also draws under `worker-src 'none'`.

## Bundle size

Without a worker, the decoding code is loaded with `import()` the first time a waveform starts. With one, that chunk is never fetched. In a Vite build of an app that calls `createWaveform` with the worker, the page's chunk was 15.9 kB and the decoding, Mediabunny included, 634 kB in the unused chunk and 652 kB in the worker's file. All sizes are before minifying.

That only holds while the app imports nothing else that decodes. `peaks`, `decodeAudio`, `audioInfo`, `thumbnails` and `videoInfo` from `scrubline` bring Mediabunny into the page. A thumbnail strip loads it with `import()` when it starts.
