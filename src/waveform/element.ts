import { createWaveform, type Waveform } from './create';

// <scrubline-waveform src="…/master.m3u8" for="video-id">: createWaveform as an element, with
// `for` naming the media element the playhead follows, in the same document or shadow root. It
// draws once both are set and again whenever one changes. The media element is looked up then, so
// it has to be in the page already, as it is when this module runs after parsing.
class WaveformElement extends HTMLElement {
  static observedAttributes = ['src', 'for'];

  #connected = false;
  #waveform: Waveform | null = null;

  // The attributes as properties, like src on <img> and htmlFor on <label>.
  get src(): string {
    return this.getAttribute('src') ?? '';
  }

  set src(value: string) {
    this.setAttribute('src', value);
  }

  get htmlFor(): string {
    return this.getAttribute('for') ?? '';
  }

  set htmlFor(value: string) {
    this.setAttribute('for', value);
  }

  connectedCallback(): void {
    this.#connected = true;
    this.#draw();
  }

  disconnectedCallback(): void {
    this.#connected = false;
    this.#waveform?.destroy();
  }

  // When the element is upgraded this runs for its attributes before connectedCallback, which
  // draws them all at once.
  attributeChangedCallback(): void {
    if (this.#connected) {
      this.#draw();
    }
  }

  #draw(): void {
    this.#waveform?.destroy();
    this.#waveform = null;
    if (!this.src || !this.htmlFor) {
      return;
    }
    const media = (this.getRootNode() as Document | ShadowRoot).getElementById(this.htmlFor);
    if (!(media instanceof HTMLMediaElement)) {
      throw new Error(`<scrubline-waveform for="${this.htmlFor}"> needs the id of a <video> or <audio>`);
    }
    this.#waveform = createWaveform({ container: this, media, url: this.src });
  }
}

// Registering is this module's side effect, which is why it's its own entry point, scrubline/element:
// importing only `scrubline` defines nothing.
customElements.define('scrubline-waveform', WaveformElement);
