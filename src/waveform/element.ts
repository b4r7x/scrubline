import { createWaveform, dispatchError } from './create';
import type { Waveform } from './types';

// Custom elements are inline unless they say otherwise, and once :host has a display, `hidden`
// needs its own rule to still hide it.
const styles = new CSSStyleSheet();
styles.replaceSync(':host { display: block } :host([hidden]) { display: none }');

// <scrubline-waveform src="…/master.m3u8" for="video-id">: createWaveform as an element, with
// `for` naming the media element the playhead follows, in the same document or shadow root. It
// draws once both are set and again whenever one changes. The media element is looked up then, so
// it has to be in the page already, as it is when this module runs after parsing.
// Like <img>, it fires load once drawn and error when the stream can't be read. A wrong `for` throws.
class WaveformElement extends HTMLElement {
  static observedAttributes = ['src', 'for'];

  #root: ShadowRoot;
  #connected = false;
  #waveform: Waveform | null = null;

  constructor() {
    super();
    // The canvas goes in here, out of reach of the page's CSS.
    this.#root = this.attachShadow({ mode: 'open' });
    this.#root.adoptedStyleSheets = [styles];
  }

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
    // Set before this class was defined, a property belongs to the element itself and hides the
    // setter. Set again through the setter, it becomes the attribute.
    for (const name of ['src', 'htmlFor'] as const) {
      if (Object.hasOwn(this, name)) {
        const value = this[name];
        Reflect.deleteProperty(this, name);
        this[name] = value;
      }
    }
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
    this.#waveform = createWaveform({ container: this.#root, media, url: this.src });
    this.#waveform.addEventListener('load', () => this.dispatchEvent(new Event('load')));
    // Fired again on the element, which decides whether it's reported.
    this.#waveform.addEventListener('error', (event) => {
      event.preventDefault();
      dispatchError(this, event.error);
    });
  }
}

// Registering is this module's side effect, which is why it's its own entry point, scrubline/element:
// importing only `scrubline` defines nothing.
customElements.define('scrubline-waveform', WaveformElement);

declare global {
  interface HTMLElementTagNameMap {
    'scrubline-waveform': WaveformElement;
  }
}
