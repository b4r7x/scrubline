import element from './samples/element.html?raw';
import functions from './samples/functions.ts?raw';
import react from './samples/react.tsx?raw';
import sprite from './samples/sprite.ts?raw';
import worker from './samples/worker.ts?raw';

export function Code() {
  return (
    <section id="use">
      <h2>Use it</h2>
      <p>There are three ways in: a custom element, functions and a React component. They take the same options, fire the same events and draw the same picture.</p>
      <h3>Custom element</h3>
      <p><code>&lt;scrubline-waveform for&gt;</code> follows the <code>&lt;video&gt;</code> or <code>&lt;audio&gt;</code> with that id. Both elements fire <code>load</code> and <code>error</code>, like <code>&lt;img&gt;</code>.</p>
      <pre><code>{element}</code></pre>
      <h3>Functions</h3>
      <p><code>createWaveform</code> and <code>createThumbnails</code> draw into a container. <code>peaks()</code> and <code>thumbnails()</code> only compute, so you can draw them your own way. <code>audioInfo()</code> gives the audio's duration, sample rate and channels, <code>decodeAudio()</code> its PCM, and <code>columns()</code> reduces the peaks to one min/max per pixel.</p>
      <pre><code>{functions}</code></pre>
      <p>For a player that shows thumbnails from a WebVTT track, <code>sprite()</code> lays the frames out on one sheet and <code>vtt()</code> writes the cues that point into it. The last cue ends at the video's duration, which <code>videoInfo()</code> reads from the playlists. Serving the two files is up to you.</p>
      <pre><code>{sprite}</code></pre>
      <h3>React</h3>
      <p><code>media</code> can be null until the ref is set; the waveform waits for it.</p>
      <pre><code>{react}</code></pre>
      <h3>Worker</h3>
      <p>The waveform decodes on the page's thread unless you hand it a worker. On Firefox, a 6 min stream took 8.6 s on the page and 4.7 s in one. You start the worker, here with Vite's <code>?worker</code>; the library never does.</p>
      <pre><code>{worker}</code></pre>
    </section>
  );
}
