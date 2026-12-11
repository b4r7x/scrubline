import { createSignal } from 'solid-js';
import element from './samples/element.html?raw';
import functions from './samples/functions.ts?raw';
import react from './samples/react.tsx?raw';
import sprite from './samples/sprite.ts?raw';
import worker from './samples/worker.ts?raw';

const EXAMPLE = 'https://example.com/master.m3u8';

// The samples' example URL becomes the stream the demo draws, so the code shown is the code for what plays.
// Each line is a block of its own, so one that wraps hangs under its start; its '\n' keeps blank lines in a copy.
function Sample(props: { code: string; src?: string }) {
  return <pre><code>{props.code.trimEnd().split('\n').map((line) => <span>{props.src ? line.split(EXAMPLE).flatMap((part, i) => (i ? [<mark>{props.src}</mark>, part] : [part])) : line}{'\n'}</span>)}</code></pre>;
}

export function Code(props: { src?: string }) {
  const ways = [
    {
      name: 'Custom element',
      body: () => <><p><code>&lt;scrubline-waveform for&gt;</code> follows the <code>&lt;video&gt;</code> or <code>&lt;audio&gt;</code> with that id. Both elements fire <code>load</code> and <code>error</code>, like <code>&lt;img&gt;</code>.</p><Sample code={element} src={props.src} /></>,
    },
    {
      name: 'Functions',
      body: () => (
        <>
          <p><code>createWaveform</code> and <code>createThumbnails</code> draw into a container. <code>peaks()</code> and <code>thumbnails()</code> only compute, so you can draw them your own way. <code>audioInfo()</code> gives the audio's duration, sample rate and channels, <code>decodeAudio()</code> its PCM, and <code>columns()</code> reduces the peaks to one min/max per pixel.</p>
          <Sample code={functions} src={props.src} />
          <p>For a player that shows thumbnails from a WebVTT track, <code>sprite()</code> lays the frames out on one sheet and <code>vtt()</code> writes the cues that point into it. The last cue ends at the video's duration, which <code>videoInfo()</code> reads from the playlists. Serving the two files is up to you.</p>
          <Sample code={sprite} src={props.src} />
        </>
      ),
    },
    {
      name: 'React',
      body: () => <><p><code>media</code> can be null until the ref is set; the waveform waits for it.</p><Sample code={react} /></>,
    },
  ];
  const [shown, setShown] = createSignal(0);
  function step(event: KeyboardEvent) {
    const next = { ArrowLeft: shown() - 1, ArrowRight: shown() + 1, Home: 0, End: ways.length - 1 }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      setShown((next + ways.length) % ways.length);
      document.getElementById(`way-${shown()}`)!.focus();
    }
  }
  return (
    <>
      <section id="use" aria-labelledby="use-heading">
        <h2 id="use-heading">Use it</h2>
        <p>There are three ways in: a custom element, functions and a React component. They take the same options, fire the same events and draw the same picture.</p>
        <div class="ways">
          <div role="tablist" aria-labelledby="use-heading" onKeyDown={step}>
            {ways.map((way, i) => <button type="button" role="tab" id={`way-${i}`} aria-controls={`way-${i}-panel`} aria-selected={shown() === i} tabIndex={shown() === i ? 0 : -1} onClick={() => setShown(i)}>{way.name}</button>)}
          </div>
          {ways.map((way, i) => <div role="tabpanel" id={`way-${i}-panel`} aria-labelledby={`way-${i}`} tabIndex={0} hidden={shown() !== i}>{way.body()}</div>)}
        </div>
      </section>
      <div class="worker">
        <h3>Worker</h3>
        <p>The waveform decodes on the page's thread unless you hand it a worker. On Firefox, a 6 min stream took 8.6 s on the page and 4.7 s in one. You start the worker, here with Vite's <code>?worker</code>; the library never does.</p>
        <Sample code={worker} src={props.src} />
      </div>
    </>
  );
}
