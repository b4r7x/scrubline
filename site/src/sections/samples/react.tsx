import { useState } from 'react';
import { Thumbnails, Waveform } from 'scrubline/react';

export function Player({ url }: { url: string }) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  return (
    <>
      <video ref={setVideo} controls />
      <Waveform url={url} media={video} onLoad={() => console.log('drawn')} />
      <Thumbnails url={url} />
    </>
  );
}
