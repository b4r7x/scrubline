import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createThumbnails } from '../draw/create.ts';
import type { Thumbnails as ThumbnailsInstance, ThumbnailsProps } from '../types.ts';

/** createThumbnails as a React component, recreated when `url` changes and destroyed on unmount. */
export function Thumbnails({ url, onLoad, onError }: ThumbnailsProps) {
  const container = useRef<HTMLDivElement>(null);
  const [strip, setStrip] = useState<ThumbnailsInstance | null>(null);

  // A layout effect, so the listeners below are on before a fetch that fails at once fires error.
  useLayoutEffect(() => {
    const created = createThumbnails({ container: container.current!, url });
    setStrip(created);
    return () => created.destroy();
  }, [url]);

  useEffect(() => {
    if (strip === null || onLoad === undefined) {
      return;
    }
    strip.addEventListener('load', onLoad);
    return () => strip.removeEventListener('load', onLoad);
  }, [strip, onLoad]);

  useEffect(() => {
    if (strip === null || onError === undefined) {
      return;
    }
    const listener = (event: ErrorEvent) => {
      event.preventDefault();
      onError(event.error);
    };
    strip.addEventListener('error', listener);
    return () => strip.removeEventListener('error', listener);
  }, [strip, onError]);

  return <div ref={container} />;
}
