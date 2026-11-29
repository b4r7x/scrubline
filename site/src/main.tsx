import { render } from 'solid-js/web';
import { Demo } from './demo/demo';
import { Code } from './sections/code';

render(() => <main><Demo /><Code /></main>, document.getElementById('root')!);
