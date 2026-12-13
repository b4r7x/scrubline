import Hls from 'hls.js';
import { createSignal, createUniqueId, onCleanup, Show } from 'solid-js';
import 'scrubline/element';
import ScrublineWorker from 'scrubline/worker?worker';

// The strip's frames are 160 px wide, each showing the moment at its left edge.
const FRAME = 160;

export function Stream(props: { src: string }) {
  const id = createUniqueId();
  const started = performance.now();
  const drawn = () => `Drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  const [waveform, setWaveform] = createSignal<{ text: string; error: boolean }>();
  const [strip, setStrip] = createSignal<{ text: string; error: boolean }>();
  const [pointer, setPointer] = createSignal<{ x: number; time: number }>();
  const hls = new Hls();
  onCleanup(() => hls.destroy());
  // A live stream's `load` waits for #EXT-X-ENDLIST, so the labels say why it's still drawing.
  const [live, setLive] = createSignal(false);
  hls.once(Hls.Events.LEVEL_LOADED, (_, { details }) => setLive(details.live));
  const drawing = () => (live() ? 'Live: drawn again as the playlist grows' : 'Drawing…');
  let video!: HTMLVideoElement;
  // Muted, so browsers let it start: the playhead runs along the waveform as the page opens.
  const moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The waveform and the strip share one time axis, so one line marks a moment on both. On the strip it snaps
  // to a frame's left edge, the moment the frame shows; a drag on the waveform keeps reporting past its ends.
  function at(event: MouseEvent, snap: number) {
    const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.floor(Math.min(Math.max(event.clientX - left, 0), width - 1) / snap) * snap;
    return { x, time: (x / width) * video.duration };
  }
  const minutes = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
  // One element, so the video is in the page by the time the waveform looks up its `for`.
  return (
    <div style="display: contents">
      <scrubline-waveform src={props.src} attr:for={id} worker={() => new ScrublineWorker()} appearance={{ height: 168, normalize: true, bar: { width: 3, gap: 1, radius: 1.5, minHeight: 2 }, playhead: { width: 2 } }} on:pointermove={(e) => setPointer(at(e, 1))} on:pointerleave={() => setPointer()} on:load={() => setWaveform({ text: drawn(), error: false })} on:error={(e) => { e.preventDefault(); setWaveform({ text: e.error.message, error: true }); }} />
      <output classList={{ error: waveform()?.error }}>{waveform()?.text ?? drawing()}</output>
      <scrubline-thumbnails src={props.src} on:pointermove={(e) => setPointer(at(e, FRAME))} on:pointerleave={() => setPointer()} on:click={(e) => { const { time } = at(e, FRAME); if (Number.isFinite(time)) video.currentTime = time; }} on:load={{ handleEvent: () => setStrip({ text: drawn(), error: false }), once: true }} on:error={(e) => { e.preventDefault(); setStrip({ text: e.error.message, error: true }); }} />
      <output classList={{ error: strip()?.error }}>{strip()?.text ?? drawing()}</output>
      <video id={id} controls autoplay={moving} muted={moving} ref={(element) => { video = element; hls.loadSource(props.src); hls.attachMedia(element); }} />
      <Show when={pointer()}>
        {(at) => <div class="scrub" aria-hidden="true" style={{ '--x': `${at().x}px`, '--frame': `${Math.floor(at().x / FRAME) * FRAME}px` }}>{Number.isFinite(at().time) && <span>{minutes(at().time)}</span>}</div>}
      </Show>
    </div>
  );
}
