const costs = [
  ['Waveform in the browser', '0.90 s, 6.0 MB', '1.50 s, 22.5 MB'],
  ['ffmpeg + audiowaveform', '2.11 s', '4.08 s'],
  ['Thumbnails in the browser', '94 frames, 0.91 s, 4.0 MB', '64 frames, 0.94 s, 22.5 MB'],
  ['ffmpeg sprite', '1.49 s', '3.08 s'],
];
const seconds = (cell: string) => parseFloat(cell.match(/([\d.]+) s\b/)![1]);
// Each cell draws its time as a bar, against the slowest run in the table.
const slowest = Math.max(...costs.flatMap(([, ...cells]) => cells.map(seconds)));

export function How() {
  return (
    <section id="how">
      <div class="steps">
        <h2>How it works</h2>
        <ol>
          <li>It reads the master playlist and picks the audio the cheapest variant plays with: the rendition of its audio group when it has one, else the variant itself.</li>
          <li>Mediabunny demuxes the segments and WebCodecs decodes them. The audio becomes min/max pairs, 480 samples each, the way audiowaveform makes them. On four test streams they match audiowaveform's to within 1.5 of its 32,768 steps.</li>
          <li>For the strip it decodes the cheapest video, or the I-frame playlist when the master lists one, and fetches only the segments the frames fall in.</li>
          <li>Both go into IndexedDB with the playlists they came from. Next time it fetches the playlists only, and decodes again if they changed, or the strip's width or the screen's pixel density did.</li>
        </ol>
        <p>A live stream's playlist is reloaded every target duration. The waveform and the strip are drawn again as it grows, <code>peaks()</code> and <code>thumbnails()</code> keep yielding until <code>#EXT-X-ENDLIST</code>, and nothing live is cached.</p>
      </div>
      <div class="costs">
        <h3>What it costs</h3>
        <p>Chromium on an Apple M4, an empty browser cache, unlimited network, median of 5 runs, 2026-12-11. The runs went back to back, so the stream hosts' CDNs had the segments cached; on a visit after the CDN had dropped them, Shaka's waveform took about 8 s. The server side is ffmpeg + audiowaveform for the peaks and an ffmpeg sprite for the frames, on the same machine. Shaka and Mux are public test streams of Big Buck Bunny, one from the Shaka Player demo assets and one from Mux. Shaka is fMP4 with the audio in its own rendition. Mux is TS with the audio muxed into the video, so the waveform downloads the cheapest variant whole.</p>
        <table>
          <thead>
            <tr><td /><th scope="col">Shaka, 6:12</th><th scope="col">Mux, 10:34</th></tr>
          </thead>
          <tbody>
            {costs.map(([name, ...cells]) => <tr><th scope="row">{name}</th>{cells.map((cell) => <td style={{ '--share': seconds(cell) / slowest }}>{cell}</td>)}</tr>)}
          </tbody>
        </table>
        <p>On these two streams the browser finished first, but a server does the work once per recording and keeps the result. scrubline does it in each viewer's browser, and the cache keeps that to once per browser.</p>
      </div>
    </section>
  );
}
