import { repository } from '../links';

export function Hero() {
  return (
    <header>
      <h1>scrubline</h1>
      <p>Waveforms and thumbnail strips for HLS recordings, decoded in the browser.</p>
      <p>Give it a playlist URL. It fetches the audio and the cheapest video, decodes them with WebCodecs and draws the waveform and a strip of frames. It needs no ffmpeg and no server of its own. Draw the same recording again and it comes back from IndexedDB in about 0.1 s.</p>
      <a href="#demo">Try it</a> <a href={repository}>GitHub</a>
    </header>
  );
}
