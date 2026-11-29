import { createThumbnails, createWaveform, peaks, thumbnails } from 'scrubline';

const url = 'https://example.com/master.m3u8';
const video = document.querySelector('video')!;

const waveform = createWaveform({
  container: document.getElementById('waveform')!,
  media: video,
  url,
});
waveform.addEventListener('load', () => console.log('drawn'));

createThumbnails({ container: document.getElementById('strip')!, url });

for await (const { sampleRate, data } of peaks(url, 480)) {
  console.log(sampleRate, data.length / 2);
}

for await (const { time, image } of thumbnails(url, { width: 160 })) {
  console.log(time, image.width);
}
