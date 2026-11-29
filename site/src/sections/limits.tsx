export function Limits() {
  return (
    <section id="limits">
      <h2>Where it stops</h2>
      <ul>
        <li>Recordings only. A live playlist isn't supported yet.</li>
        <li>It needs WebCodecs: Chrome and Edge 94+, Firefox 130+ on desktop, Safari 26+.</li>
        <li>The stream's server has to send CORS headers.</li>
        <li>The waveform and the strip take their width when they're drawn. Resize the window and they aren't redrawn.</li>
      </ul>
    </section>
  );
}
