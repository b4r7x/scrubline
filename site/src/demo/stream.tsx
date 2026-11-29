import Hls from 'hls.js';
import { createSignal, createUniqueId, onCleanup } from 'solid-js';
import 'scrubline/element';
import ScrublineWorker from 'scrubline/worker?worker';

export function Stream(props: { src: string }) {
  const id = createUniqueId();
  const started = performance.now();
  const drawn = () => `Drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  const [waveform, setWaveform] = createSignal({ text: 'Drawing…', error: false });
  const [strip, setStrip] = createSignal({ text: 'Drawing…', error: false });
  const hls = new Hls();
  onCleanup(() => hls.destroy());
  return (
    <>
      <video id={id} controls ref={(video) => { hls.loadSource(props.src); hls.attachMedia(video); }} />
      <scrubline-waveform src={props.src} attr:for={id} prop:worker={() => new ScrublineWorker()} on:load={() => setWaveform({ text: drawn(), error: false })} on:error={(e) => { e.preventDefault(); setWaveform({ text: e.error.message, error: true }); }} />
      <output classList={{ error: waveform().error }}>{waveform().text}</output>
      <scrubline-thumbnails src={props.src} on:load={{ handleEvent: () => setStrip({ text: drawn(), error: false }), once: true }} on:error={(e) => { e.preventDefault(); setStrip({ text: e.error.message, error: true }); }} />
      <output classList={{ error: strip().error }}>{strip().text}</output>
    </>
  );
}
