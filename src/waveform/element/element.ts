import { withDefaults } from '../draw/appearance.ts';
import { dispatchError } from '../../core/events.ts';
import { createWaveform } from '../draw/create.ts';
import type { FullAppearance, SeekEvent, Waveform, WaveformAppearance } from '../types.ts';

// Custom elements are inline by default, and :host's display would override [hidden].
const styles = new CSSStyleSheet();
styles.replaceSync(':host { display: block } :host([hidden]) { display: none }');

/**
 * `<scrubline-waveform src for readonly>`: createWaveform as a custom element. `for` is the id of
 * the `<video>` or `<audio>` to follow. Fires `load` and `error` like `<img>`, and `seek` like
 * createWaveform.
 */
class WaveformElement extends HTMLElement {
  static observedAttributes = ['src', 'for', 'readonly'];

  #root: ShadowRoot;
  #connected = false;
  #waveform: Waveform | null = null;
  #appearance: WaveformAppearance = {};
  #worker: (() => Worker) | undefined;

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

  /** Shows the playhead but takes no seek. Setting it doesn't recreate the waveform. */
  get readOnly(): boolean {
    return this.hasAttribute('readonly');
  }

  set readOnly(value: boolean) {
    this.toggleAttribute('readonly', value);
  }

  /** Not reflected to an attribute. Setting it restyles the waveform without recreating it. */
  get appearance(): WaveformAppearance {
    return this.#appearance;
  }

  set appearance(value: WaveformAppearance) {
    this.#appearance = value;
    this.#waveform?.setAppearance(value);
  }

  /** As in createWaveform: a function gets a copy of the current appearance, every option filled in, to change. */
  setAppearance(next: WaveformAppearance | ((appearance: FullAppearance) => void)): void {
    if (typeof next === 'function') {
      const copy = structuredClone(withDefaults(this.#appearance));
      next(copy);
      next = copy;
    }
    this.appearance = next;
  }

  /** As in createWaveform. Not reflected to an attribute. Setting it draws the waveform again. */
  get worker(): (() => Worker) | undefined {
    return this.#worker;
  }

  set worker(value: (() => Worker) | undefined) {
    this.#worker = value;
    if (this.#connected) {
      this.#draw();
    }
  }

  connectedCallback(): void {
    // A property set before the upgrade shadows the setter, so it's set again through it.
    for (const name of ['src', 'htmlFor', 'readOnly', 'appearance', 'worker'] as const) {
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
  attributeChangedCallback(name: string): void {
    if (name === 'readonly') {
      if (this.#waveform) {
        this.#waveform.readOnly = this.readOnly;
      }
    } else if (this.#connected) {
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
    this.#waveform = createWaveform({
      container: this.#root,
      media,
      url: this.src,
      appearance: this.#appearance,
      readOnly: this.readOnly,
      worker: this.#worker,
    });
    this.#waveform.addEventListener('load', () => this.dispatchEvent(new Event('load')));
    this.#waveform.addEventListener('error', (event) => {
      event.preventDefault();
      dispatchError(this, event.error);
    });
    this.#waveform.addEventListener('seek', (event) => {
      if (!this.dispatchEvent(Object.assign(new Event('seek', { cancelable: true }), { time: event.time }))) {
        event.preventDefault();
      }
    });
  }
}

interface WaveformElementEventMap extends HTMLElementEventMap {
  seek: SeekEvent;
}

// Declaration merging adds the seek event to the element's addEventListener.
interface WaveformElement {
  addEventListener<K extends keyof WaveformElementEventMap>(
    type: K,
    listener: (this: WaveformElement, event: WaveformElementEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<K extends keyof WaveformElementEventMap>(
    type: K,
    listener: (this: WaveformElement, event: WaveformElementEventMap[K]) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ): void;
}

customElements.define('scrubline-waveform', WaveformElement);

declare global {
  interface HTMLElementTagNameMap {
    'scrubline-waveform': WaveformElement;
  }
}
