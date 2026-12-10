export function Limits() {
  return (
    <section id="limits">
      <h2>Where it stops</h2>
      <ul>
        <li>A live stream is drawn from where the page joined it.</li>
        <li>It needs WebCodecs: Chrome and Edge 94+, Firefox 130+ on desktop, Safari 26+. Browsers turn it on only for https:// pages and localhost.</li>
        <li>The stream's server has to send CORS headers.</li>
      </ul>
    </section>
  );
}
