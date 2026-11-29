export function Limits() {
  return (
    <section id="limits">
      <h2>Where it stops</h2>
      <ul>
        <li>A live stream is drawn from where the page joined it, and drawn again as its playlist grows.</li>
        <li>It needs WebCodecs: Chrome and Edge 94+, Firefox 130+ on desktop, Safari 26+.</li>
        <li>The stream's server has to send CORS headers.</li>
        <li>The waveform and the strip take their width when they're drawn. Resize the window and they aren't redrawn.</li>
      </ul>
    </section>
  );
}
