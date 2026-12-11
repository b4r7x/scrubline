import { dispatchError } from '../../core/events.ts';
import { createThumbnails } from '../draw/create.ts';
import type { Thumbnails } from '../types.ts';

// Custom elements are inline by default, and :host's display would override [hidden].
const styles = new CSSStyleSheet();
styles.replaceSync(':host { display: block } :host([hidden]) { display: none }');

/** `<scrubline-thumbnails src>`: createThumbnails as a custom element. Fires `load` and `error` like `<img>`. */
class ThumbnailsElement extends HTMLElement {
  static observedAttributes = ['src'];

  #root: ShadowRoot;
  #connected = false;
  #strip: Thumbnails | null = null;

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

  connectedCallback(): void {
    // A property set before the upgrade shadows the setter, so it's set again through it.
    if (Object.hasOwn(this, 'src')) {
      const value = this.src;
      Reflect.deleteProperty(this, 'src');
      this.src = value;
    }
    this.#connected = true;
    this.#draw();
  }

  disconnectedCallback(): void {
    this.#connected = false;
    this.#strip?.destroy();
  }

  // On upgrade this runs before connectedCallback, which draws once.
  attributeChangedCallback(): void {
    if (this.#connected) {
      this.#draw();
    }
  }

  #draw(): void {
    this.#strip?.destroy();
    this.#strip = null;
    if (!this.src) {
      return;
    }
    this.#strip = createThumbnails({ container: this.#root, url: this.src });
    this.#strip.addEventListener('load', () => this.dispatchEvent(new Event('load')));
    this.#strip.addEventListener('error', (event) => {
      event.preventDefault();
      dispatchError(this, event.error);
    });
  }
}

customElements.define('scrubline-thumbnails', ThumbnailsElement);

declare global {
  interface HTMLElementTagNameMap {
    'scrubline-thumbnails': ThumbnailsElement;
  }
}
