import { createWaveform, dispatchError } from './create';
import type { Waveform, WaveformAppearance } from './types';

// Custom elements are inline by default, and :host's display would override [hidden].
const styles = new CSSStyleSheet();
styles.replaceSync(':host { display: block } :host([hidden]) { display: none }');

/**
 * `<scrubline-waveform src for>`: createWaveform as a custom element. `for` is the id of the
 * `<video>` or `<audio>` to follow. Fires `load` and `error` like `<img>`.
 */
class WaveformElement extends HTMLElement {
  static observedAttributes = ['src', 'for'];

  #root: ShadowRoot;
  #connected = false;
  #waveform: Waveform | null = null;
  #appearance: WaveformAppearance = {};

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });
    this.#root.adoptedStyleSheets = [styles];
  }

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

  /** Not reflected to an attribute. Setting it restyles the waveform without recreating it. */
  get appearance(): WaveformAppearance {
    return this.#appearance;
  }

  set appearance(value: WaveformAppearance) {
    this.#appearance = value;
    this.#waveform?.setAppearance(value);
  }

  connectedCallback(): void {
    // A property set before the upgrade shadows the setter, so it's set again through it.
    for (const name of ['src', 'htmlFor', 'appearance'] as const) {
      if (Object.hasOwn(this, name)) {
        const value = this[name];
        Reflect.deleteProperty(this, name);
        Reflect.set(this, name, value);
      }
    }
    this.#connected = true;
    this.#draw();
  }

  disconnectedCallback(): void {
    this.#connected = false;
    this.#waveform?.destroy();
  }

  // On upgrade this runs before connectedCallback, which draws once for all attributes.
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
    this.#waveform = createWaveform({ container: this.#root, media, url: this.src, appearance: this.#appearance });
    this.#waveform.addEventListener('load', () => this.dispatchEvent(new Event('load')));
    this.#waveform.addEventListener('error', (event) => {
      event.preventDefault();
      dispatchError(this, event.error);
    });
  }
}

customElements.define('scrubline-waveform', WaveformElement);

declare global {
  interface HTMLElementTagNameMap {
    'scrubline-waveform': WaveformElement;
  }
}
