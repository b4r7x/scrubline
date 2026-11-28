import Hls from 'hls.js';
import { createSignal, createUniqueId, onCleanup } from 'solid-js';
import 'scrubline/element';
import ScrublineWorker from 'scrubline/worker?worker';

export function Stream(props: { src: string }) {
  const id = createUniqueId();
  const started = performance.now();
  const drawn = () => `Drawn in ${((performance.now() - started) / 1000).toFixed(1)} s`;
  const [waveform, setWaveform] = createSignal('Drawing…');
  const [strip, setStrip] = createSignal('Drawing…');
  const hls = new Hls();
  onCleanup(() => hls.destroy());
  return (
    <>
      <video id={id} controls ref={(video) => { hls.loadSource(props.src); hls.attachMedia(video); }} />
      <scrubline-waveform src={props.src} attr:for={id} prop:worker={() => new ScrublineWorker()} on:load={() => setWaveform(drawn())} on:error={(e) => { e.preventDefault(); setWaveform(e.error.message); }} />
      <output>{waveform()}</output>
      <scrubline-thumbnails src={props.src} on:load={() => setStrip(drawn())} on:error={(e) => { e.preventDefault(); setStrip(e.error.message); }} />
      <output>{strip()}</output>
    </>
  );
}
