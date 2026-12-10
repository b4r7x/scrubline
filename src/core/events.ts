export interface Events<M> extends EventTarget {
  // The two signatures per method are how lib.dom types an EventTarget's own events.
  addEventListener<K extends keyof M>(
    type: K,
    listener: (event: M[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<K extends keyof M>(
    type: K,
    listener: (event: M[K]) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): void;
}

export function dispatchError(target: EventTarget, error: unknown): void {
  if (target.dispatchEvent(new ErrorEvent('error', { error, cancelable: true }))) {
    reportError(error);
  }
}
