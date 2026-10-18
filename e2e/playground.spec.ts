import { expect, test } from '@playwright/test';
import streams from '../streams.json' with { type: 'json' };

test('shows a preset button for every stream', async ({ page }) => {
  await page.goto('/');
  for (const stream of streams) {
    await expect(page.getByRole('button', { name: stream.label })).toBeVisible();
  }
});
