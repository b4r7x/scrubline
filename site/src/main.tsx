import { render } from 'solid-js/web';
import './base.css';
import { Demo } from './demo/demo';
import { Footer } from './sections/footer';
import { Hero } from './sections/hero';
import { How } from './sections/how';
import { Limits } from './sections/limits';
import './sections/sections.css';

render(() => <><Hero /><main><Demo /><How /><Limits /></main><Footer /></>, document.getElementById('root')!);
