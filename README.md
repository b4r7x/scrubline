# scrubline

Waveforms and thumbnail strips for HLS streams, recorded or live, decoded in the browser.

Give it a playlist URL. It fetches the audio and the cheapest video, decodes them with WebCodecs and draws the waveform and a strip of frames. Draw the same recording again and it comes back from IndexedDB in about 0.1 s.

## Install

```sh
npm install scrubline
```

It ships as ES modules for a bundler, and React is an optional peer dependency that only `scrubline/react` needs.

## Use it

There are three ways in: a custom element, functions and a React component. They take the same options, fire the same events and draw the same picture.

### Custom element

`<scrubline-waveform for>` follows the `<video>` or `<audio>` with that id. It looks the id up once `src` and `for` are both set, in its own document or shadow root, so the media element has to be there by then. An id that doesn't name a `<video>` or `<audio>` throws. Both elements fire `load` and `error`, like `<img>`.

```html
<script type="module">
  import 'scrubline/element';
</script>

<video id="player" controls></video>
<scrubline-waveform src="https://example.com/master.m3u8" for="player"></scrubline-waveform>
<scrubline-thumbnails src="https://example.com/master.m3u8"></scrubline-thumbnails>
```

### Functions

`createWaveform` and `createThumbnails` draw into a container. `peaks()` and `thumbnails()` only compute, and yield as they decode, so you can draw them your own way. `audioInfo()` gives the audio's duration, sample rate and channels, `decodeAudio()` its PCM, and `columns()` reduces the peaks to one min/max per pixel.

```ts
import { createThumbnails, createWaveform, peaks, thumbnails } from 'scrubline';

const url = 'https://example.com/master.m3u8';
const video = document.querySelector('video')!;

const waveform = createWaveform({
  container: document.getElementById('waveform')!,
  media: video,
  url,
});
waveform.addEventListener('load', () => console.log('drawn'));

createThumbnails({ container: document.getElementById('strip')!, url });

for await (const { sampleRate, data } of peaks(url, 480)) {
  console.log(sampleRate, data.length / 2);
}

for await (const { time, image } of thumbnails(url, { width: 160 })) {
  console.log(time, image.width);
}
```

For a player that shows thumbnails from a WebVTT track, `sprite()` lays the frames out on one sheet and `vtt()` writes the cues that point into it. The last cue ends at the video's duration, which `videoInfo()` reads from the playlists. Serving the two files is up to you.

```ts
import { sprite, thumbnails, videoInfo, vtt } from 'scrubline';

const url = 'https://example.com/master.m3u8';

const frames = [];
for await (const frame of thumbnails(url, { width: 160 })) {
  frames.push(frame);
}
const { duration } = await videoInfo(url);
const { width, height, tiles } = sprite(frames.length, 160, frames[0].image.height, 10);

const sheet = new OffscreenCanvas(width, height);
const context = sheet.getContext('2d')!;
frames.forEach(({ image }, i) => context.drawImage(image, tiles[i].x, tiles[i].y));
const jpeg = await sheet.convertToBlob({ type: 'image/jpeg' });

const track = vtt(frames.map(({ time }) => time), duration, 'sheet.jpg', tiles);
console.log(jpeg.size, track);
```

### React

React 18 or 19, an optional peer dependency. `media` can be null until the ref is set; the waveform waits for it.

```tsx
import { useState } from 'react';
import { Thumbnails, Waveform } from 'scrubline/react';

export function Player({ url }: { url: string }) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  return (
    <>
      <video ref={setVideo} controls />
      <Waveform url={url} media={video} onLoad={() => console.log('drawn')} />
      <Thumbnails url={url} />
    </>
  );
}
```

### Worker

The waveform decodes on the page's thread unless you hand it a worker. On Firefox, a 6 min stream took 8.6 s on the page and 4.7 s in one. You start the worker, here with Vite's `?worker`; the library never does. [docs/worker.md](docs/worker.md) has webpack, Next.js and esbuild, the CSP rule and the bundle sizes.

```ts
import { createWaveform } from 'scrubline';
import ScrublineWorker from 'scrubline/worker?worker';

createWaveform({
  container: document.getElementById('waveform')!,
  media: document.querySelector('video')!,
  url: 'https://example.com/master.m3u8',
  worker: () => new ScrublineWorker(),
});
```

## Seeking and events

The waveform is a `role="slider"` named "Seek", and its `aria-valuetext` says where the media is, as "1:05 of 10:34". A press seeks the media there, a drag keeps seeking, the arrow keys step 5 s, and Home and End go to the ends. Each one first fires a cancelable `seek` event with the `time`, so a player with its own seek API can take over; React's `onSeek` does that. `readOnly` (`readonly` on the element) turns all of it off: the playhead still moves, but there's no slider and no Tab stop, and a touch scrolls the page.

`load` comes once the whole stream is drawn, and on a live stream once its playlist ends. `error` comes when the stream can't be decoded, after which the playhead stops and the waveform takes no seek. It's also reported as uncaught unless a listener calls `preventDefault()`; React's `onError` takes it instead.

The colors, the bars, the playhead and the focus ring are set with an `appearance` object or CSS: see [docs/appearance.md](docs/appearance.md).

## How it works

1. It reads the master playlist and picks the audio the cheapest variant plays with: the rendition of its audio group when it has one, else the variant itself.
2. Mediabunny demuxes the segments and WebCodecs decodes them. The audio becomes min/max pairs, 480 samples each, the way audiowaveform makes them. On four test streams they match audiowaveform's to within 1.5 of its 32,768 steps.
3. For the strip it decodes the cheapest video, or the I-frame playlist when the master lists one, and fetches only the segments the frames fall in.
4. Both go into IndexedDB, the strip as a PNG, in the databases `scrubline` and `scrubline-strips`, with the playlists they came from. Next time it fetches the playlists only, and decodes again if they changed, or the strip's width or the screen's pixel density did.

A live stream's playlist is reloaded every target duration. The waveform and the strip are drawn again as it grows, `peaks()` and `thumbnails()` keep yielding until `#EXT-X-ENDLIST`, and nothing live is cached.

## What it costs

Chromium on an Apple M4, an empty browser cache, unlimited network, median of 5 runs, 2026-12-11. The runs went back to back, so the stream hosts' CDNs had the segments cached; on a visit after the CDN had dropped them, Shaka's waveform took about 8 s. The server side is ffmpeg + audiowaveform for the peaks and an ffmpeg sprite for the frames, on the same machine. Shaka and Mux are public test streams of Big Buck Bunny, one from the Shaka Player demo assets and one from Mux. Shaka is fMP4 with the audio in its own rendition. Mux is TS with the audio muxed into the video, so the waveform downloads the cheapest variant whole.

| | Shaka, 6:12 | Mux, 10:34 |
|---|---|---|
| Waveform in the browser | 0.90 s, 6.0 MB | 1.50 s, 22.5 MB |
| ffmpeg + audiowaveform | 2.11 s | 4.08 s |
| Thumbnails in the browser | 94 frames, 0.91 s, 4.0 MB | 64 frames, 0.94 s, 22.5 MB |
| ffmpeg sprite | 1.49 s | 3.08 s |

On these two streams the browser finished first, but a server does the work once per recording and keeps the result. scrubline does it in each viewer's browser, and the cache keeps that to once per browser.

[docs/benchmarks.md](docs/benchmarks.md) has the same runs at 100 and 20 Mbps, the spread of each median and the time to the first peaks.

## Where it stops

- It needs WebCodecs: Chrome and Edge 99+, Firefox 130+ on desktop, Safari 26+. Browsers turn it on only for https:// pages and localhost.
- The stream's server has to send CORS headers.
- A live stream is drawn from where the page joined it.

## Docs

- [docs/appearance.md](docs/appearance.md): colors, bars, the playhead and the focus ring.
- [docs/worker.md](docs/worker.md): starting the worker with each bundler, the CSP rule, the bundle sizes.
- [docs/benchmarks.md](docs/benchmarks.md): the measurements, written by `pnpm bench`.
- [docs/structure.md](docs/structure.md): the folders, and the rules for what goes where.
- [docs/testing.md](docs/testing.md): how it's tested, and the commands.

## License

[MIT](LICENSE). Mediabunny, which does the demuxing, is a dependency under MPL-2.0, used with its files unchanged.
