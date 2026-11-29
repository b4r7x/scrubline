import { render } from 'solid-js/web';
import { Demo } from './demo/demo';
import { Code } from './sections/code';
import { Footer } from './sections/footer';
import { Hero } from './sections/hero';

render(() => <><Hero /><main><Demo /><Code /></main><Footer /></>, document.getElementById('root')!);
