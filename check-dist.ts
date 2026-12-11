// pnpm build runs this: a bundler must keep what dist/ does on import, and Next must see scrubline/react as client code.
import { readFileSync } from 'node:fs';
import { build } from 'vite';

const { exports } = JSON.parse(readFileSync('package.json', 'utf8')).publishConfig;

const bundle = async (entry: string) => {
  const { output } = (await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, rolldownOptions: { input: 'entry' } },
    plugins: [{ name: 'entry', resolveId: (id) => (id === 'entry' ? id : null), load: (id) => (id === 'entry' ? `import '${exports[entry]}';` : null) }],
  })) as { output: { code: string }[] };
  return output[0].code;
};

if ((await bundle('./element')).split('customElements.define(').length !== 3) throw new Error("A bundled scrubline/element doesn't define both elements");
if (!(await bundle('./worker')).includes('onmessage')) throw new Error('A bundled scrubline/worker is empty');
if (!readFileSync(exports['./react'], 'utf8').startsWith("'use client'")) throw new Error("scrubline/react doesn't start with 'use client'");
