import { createResource, createSignal, For, Match, Switch } from 'solid-js';
import { Code } from '../sections/code';
import { check } from './check';
import { link } from './permalink';
import { presets } from './presets';
import { Stream } from './stream';
import './demo.css';

export function Demo() {
  if (!('AudioDecoder' in window)) {
    return <><section id="demo"><header><h2>Try it</h2><p>{isSecureContext ? 'This browser has no WebCodecs, which scrubline decodes with. Chrome and Edge 99+, Firefox 130+ on desktop and Safari 26+ have it.' : 'scrubline decodes with WebCodecs, which browsers turn off on http:// pages other than localhost. Open this page over https:// or on localhost.'}</p></header></section><Code /></>;
  }
  const [src, setSrc] = createSignal(new URLSearchParams(location.search).get('src') || presets[0].url);
  const [problem, { refetch }] = createResource(src, check);
  const [copied, setCopied] = createSignal(false);
  let timer: ReturnType<typeof setTimeout>;
  function load(url: string) {
    history.replaceState(null, '', link(url));
    if (url === src()) refetch();
    setSrc(url);
  }
  return (
    <section id="demo" class="stage">
      <header>
        <h2>Try it</h2>
        <p>Pick a stream or paste your own <code>.m3u8</code>. Its server has to send CORS headers.</p>
      </header>
      <div class="bar">
        <div class="presets">
          <For each={presets}>{(preset) => <button type="button" class="preset" aria-current={src() === preset.url} onClick={() => load(preset.url)}>{preset.label} <small>{preset.note}</small></button>}</For>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); load(new FormData(e.currentTarget).get('src') as string); }}>
          <label>Playlist URL <input name="src" type="url" required placeholder="https://…/master.m3u8" value={src()} /></label>
          <button>Draw</button>
        </form>
        <button type="button" class="copy" onClick={async () => { await navigator.clipboard.writeText(new URL(link(src()), location.href).href); setCopied(true); clearTimeout(timer); timer = setTimeout(() => setCopied(false), 2000); }}>{copied() ? 'Copied' : 'Copy link'}</button>
      </div>
      <Switch fallback={<Stream src={src()} />}>
        <Match when={problem.loading}><p role="status">Reading the playlist…</p></Match>
        <Match when={problem()}><p role="alert">{problem()}</p></Match>
      </Switch>
      <Code src={src()} />
    </section>
  );
}
