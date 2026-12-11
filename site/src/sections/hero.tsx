import { repository } from './links';

export function Hero() {
  return (
    <header class="hero">
      <h1><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 13v6M11 9v14M16 5v22M21 10v12M26 13v6" /></svg>scrubline</h1>
      <a href={repository}>GitHub</a>
      <p class="lead">Waveforms and thumbnail strips for HLS streams, recorded or live, decoded in the browser.</p>
      <p>Give it a playlist URL. It fetches the audio and the cheapest video, decodes them with WebCodecs and draws the waveform and a strip of frames. It needs no ffmpeg and no server of its own. Draw the same recording again and it comes back from IndexedDB in about 0.1 s.</p>
    </header>
  );
}
