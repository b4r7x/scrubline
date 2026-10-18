import { decodeAudio } from '../../../src/core/audio/decode';

export function attachAudio(url: string, root: HTMLElement): void {
  const el = document.createElement('p');
  el.textContent = 'Audio: decoding…';
  root.append(el);

  async function run(): Promise<void> {
    let peak = 0;
    for await (const chunk of decodeAudio(url)) {
      // Loading another stream removes this panel; stop decoding the old one.
      if (!el.isConnected) {
        return;
      }
      for (const channel of chunk.channels) {
        for (const value of channel) {
          peak = Math.max(peak, Math.abs(value));
        }
      }
      const end = chunk.timestamp + chunk.channels[0].length / chunk.sampleRate;
      el.textContent = `Audio: ${end.toFixed(2)} s, ${chunk.sampleRate} Hz, ${chunk.channels.length} ch, peak ${peak.toFixed(3)}`;
    }
  }

  run().catch((error: Error) => {
    el.textContent = `Audio: ${error.message}`;
  });
}
