import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { connectWithToken, setupE2E, type E2EContext } from './helpers';

const capture = process.env.CAPTURE_SCREENSHOTS === '1';

test.skip(!capture, 'Set CAPTURE_SCREENSHOTS=1 to capture documentation screenshots');

let ctx: E2EContext;

test.beforeEach(async () => {
  if (!capture) return;
  fs.mkdirSync(path.resolve('docs/screenshots'), { recursive: true });
  ctx = await setupE2E();
});

test.afterEach(async () => {
  if (!capture) return;
  await ctx?.cleanup();
});

test('capture popup screenshots', async () => {
  const { popup, serverUrl } = ctx;
  await connectWithToken(popup, serverUrl);
  await expect(
    popup.locator('article[aria-label="Linkwarden Docs"] img[src^="blob:"]'),
  ).toBeVisible();
  const loadMore = popup.getByRole('button', { name: 'Load more bookmarks' });
  if (await loadMore.isVisible().catch(() => false)) await loadMore.click();
  await expect(
    popup.locator('article[aria-label="Rust Programming Language"]'),
  ).toBeVisible();
  await popup.waitForTimeout(4500);
  await popup.screenshot({
    path: 'docs/screenshots/library-light.png',
    animations: 'disabled',
  });

  await popup.getByRole('button', { name: 'Collections' }).click();
  await expect(popup.getByRole('heading', { name: 'Collections' })).toBeVisible();
  await popup.waitForTimeout(250);
  await popup.screenshot({
    path: 'docs/screenshots/collections-light.png',
    animations: 'disabled',
  });

  await popup.getByRole('button', { name: 'Settings' }).click();
  await popup.getByRole('button', { name: 'Dark' }).click();
  await popup.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(popup.locator('html')).toHaveClass(/dark/);
  await popup.waitForTimeout(400);
  await popup.screenshot({
    path: 'docs/screenshots/library-dark.png',
    animations: 'disabled',
  });
});
