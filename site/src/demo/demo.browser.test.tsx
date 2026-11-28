import { render } from 'solid-js/web';
import { expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Demo } from './demo';

const drawn = expect.stringMatching(/^Drawn in \d+\.\d s$/);
const statuses = () => [...document.querySelectorAll('output')].map((output) => output.textContent);

function show() {
  onTestFinished(render(() => <Demo />, document.body));
}

test('draws the waveform and the strip of the recording in ?src=', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  await expect.element(page.getByLabelText('Playlist URL')).toHaveValue('/sine/muxed/master.m3u8');
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
});

test('draws a playlist pasted into the form and puts it in the link', async () => {
  history.replaceState(null, '', '?src=/sine/muxed/master.m3u8');
  show();
  const [player] = document.getElementsByTagName('video');
  const url = `${location.origin}/sine/separate/master.m3u8`;
  await userEvent.fill(page.getByLabelText('Playlist URL'), url);
  await userEvent.click(page.getByRole('button', { name: 'Draw', exact: true }));
  expect(location.search).toBe(`?src=${url}`);
  expect(player.isConnected).toBe(false);
  await expect.poll(statuses, { timeout: 10000 }).toEqual([drawn, drawn]);
});
