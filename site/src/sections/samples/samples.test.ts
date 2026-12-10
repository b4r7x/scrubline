import { expect, test } from 'vitest';
import readme from '../../../../README.md?raw';

const samples = import.meta.glob<string>(['./*', '!./samples.test.ts'], { query: '?raw', import: 'default', eager: true });

test('the README shows every sample as it is', () => {
  for (const [name, sample] of Object.entries(samples)) expect(readme, name).toContain(`\`\`\`${name.split('.').pop()}\n${sample}\`\`\``);
});
