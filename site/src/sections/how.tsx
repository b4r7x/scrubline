export function How() {
  return (
    <section id="how">
      <h2>How it works</h2>
      <ol>
        <li>It reads the master playlist and picks the audio the cheapest variant plays with: the rendition of its audio group when it has one, else the variant itself.</li>
        <li>Mediabunny demuxes the segments and WebCodecs decodes them. The audio becomes min/max pairs, 480 samples each, the way audiowaveform makes them. On four test streams they match audiowaveform's to within 1.5 of its 32,768 steps.</li>
        <li>For the strip it decodes the cheapest video, or the I-frame playlist when the master lists one, and fetches only the segments the frames fall in.</li>
        <li>Both go into IndexedDB with the playlists they came from. Next time it fetches the playlists only, and decodes again if they changed or the strip's width did.</li>
      </ol>
      <p>A live stream's playlist is reloaded every target duration. The waveform and the strip are drawn again as it grows, <code>peaks()</code> and <code>thumbnails()</code> keep yielding until <code>#EXT-X-ENDLIST</code>, and nothing live is cached.</p>
      <h3>What it costs</h3>
      <p>Chromium on an Apple M4, nothing cached, unlimited network, median of 5 runs, 2026-11-26. The server side is ffmpeg + audiowaveform for the peaks and an ffmpeg sprite for the frames, on the same machine. Shaka and Mux are public test streams of Big Buck Bunny, one from the Shaka Player demo assets and one from Mux. Shaka is fMP4 with the audio in its own rendition. Mux is TS with the audio muxed into the video, so the waveform downloads the cheapest variant whole.</p>
      <table>
        <thead>
          <tr><td /><th scope="col">Shaka, 6:12</th><th scope="col">Mux, 10:34</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Waveform in the browser</th><td>1.35 s, 6.0 MB</td><td>1.21 s, 22.5 MB</td></tr>
          <tr><th scope="row">ffmpeg + audiowaveform</th><td>2.03 s</td><td>3.34 s</td></tr>
          <tr><th scope="row">Thumbnails in the browser</th><td>94 frames, 1.05 s, 4.0 MB</td><td>64 frames, 0.77 s, 22.5 MB</td></tr>
          <tr><th scope="row">ffmpeg sprite</th><td>1.47 s</td><td>2.54 s</td></tr>
        </tbody>
      </table>
      <p>On these two streams the browser finished first, but a server does the work once per recording and keeps the result. scrubline does it in each viewer's browser, and the cache keeps that to once per browser.</p>
    </section>
  );
}
