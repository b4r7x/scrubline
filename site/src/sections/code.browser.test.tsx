import { render } from 'solid-js/web';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Code } from './code';
import functions from './samples/functions.ts?raw';
import './sections.css';

test('copies a sample as its text, blank lines included, with the drawn stream in place of the example URL', async () => {
  const src = '/sine/muxed/master.m3u8';
  onTestFinished(render(() => <Code src={src} />, document.body));
  await userEvent.click(page.getByRole('tab', { name: 'Functions' }));
  getSelection()!.selectAllChildren(page.getByRole('tabpanel', { name: 'Functions' }).element().querySelector('pre')!);
  await userEvent.copy();
  expect(await navigator.clipboard.readText()).toBe(functions.trimEnd().replaceAll('https://example.com/master.m3u8', src));
});

test('moves the selected tab and the focus with the arrow keys, Home and End, wrapping at the ends', async () => {
  onTestFinished(render(() => <Code />, document.body));
  await userEvent.click(page.getByRole('tab', { name: 'Custom element' }));
  for (const [key, name] of [['ArrowLeft', 'React'], ['Home', 'Custom element'], ['End', 'React'], ['ArrowRight', 'Custom element']]) {
    await userEvent.keyboard(`{${key}}`);
    await expect.element(page.getByRole('tab', { name, selected: true })).toHaveFocus();
    await expect.element(page.getByRole('tabpanel', { name })).toBeVisible();
  }
});
