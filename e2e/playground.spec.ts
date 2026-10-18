import { expect, test } from '@playwright/test';

test('separate fixture uses the audio rendition', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Fixture: sine, separate audio, fMP4' }).click();

  await expect(page.getByText('Audio source: separate rendition "audio_0"')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'audio audio_0' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'fMP4' }).first()).toBeVisible();
});

test('muxed fixture uses the lowest variant', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Fixture: sine, muxed, TS' }).click();

  await expect(page.getByText('Audio source: muxed, lowest-bandwidth variant')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'TS', exact: true }).first()).toBeVisible();
});
