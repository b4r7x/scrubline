import { sprite, thumbnails, videoInfo, vtt } from 'scrubline';

const url = 'https://example.com/master.m3u8';

const frames = [];
for await (const frame of thumbnails(url, { width: 160 })) {
  frames.push(frame);
}
const { duration } = await videoInfo(url);
const { width, height, tiles } = sprite(frames.length, 160, frames[0].image.height, 10);

const sheet = new OffscreenCanvas(width, height);
const context = sheet.getContext('2d')!;
frames.forEach(({ image }, i) => context.drawImage(image, tiles[i].x, tiles[i].y));
const jpeg = await sheet.convertToBlob({ type: 'image/jpeg' });

const track = vtt(frames.map(({ time }) => time), duration, 'sheet.jpg', tiles);
console.log(jpeg.size, track);
