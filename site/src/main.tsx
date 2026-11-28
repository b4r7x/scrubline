import { render } from 'solid-js/web';
import { Stream } from './demo/stream';

render(() => <Stream src="https://storage.googleapis.com/shaka-demo-assets/bbb-dark-truths-hls/hls.m3u8" />, document.getElementById('root')!);
