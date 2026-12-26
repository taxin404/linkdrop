import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  chromium,
  expect,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { startMockServer, type MockState } from './mock-linkwarden';

export function prepareExtension(): string {
  const source = path.resolve('.output/chrome-mv3');
  if (!fs.existsSync(source)) {
    throw new Error('Chromium build not found. Run npm run build:chromium first.');
  }
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'linkdrop-ext-'));
  fs.cpSync(source, dest, { recursive: true });
  const manifestPath = path.join(dest, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  // Test-only: pre-grant host access to the local mock server so the browser
  // does not show a native permission prompt that Playwright cannot click.
  manifest.host_permissions = ['http://127.0.0.1/*', 'http://localhost/*'];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return dest;
}

export interface E2EContext {
  context: BrowserContext;
  popup: Page;
  extensionId: string;
  serverUrl: string;
  state: MockState;
  extensionPath: string;
  profileDir: string;
  cleanup: () => Promise<void>;
}

export async function launchExtension(): Promise<{
  context: BrowserContext;
  extensionId: string;
  extensionPath: string;
  profileDir: string;
  cleanup: () => Promise<void>;
}> {
  const extensionPath = prepareExtension();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'linkdrop-profile-'));
  const context = await chromium.launchPersistentContext(profileDir, {
    channel: 'chromium',
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--no-sandbox',
      '--disable-dev-shm-usage',
    ],
    viewport: { width: 440, height: 600 },
  });
  let [worker] = context.serviceWorkers();
  if (!worker) {
    worker = await context.waitForEvent('serviceworker', { timeout: 20_000 });
  }
  const extensionId = new URL(worker.url()).host;
  return {
    context,
    extensionId,
    extensionPath,
    profileDir,
    cleanup: async () => {
      await context.close();
      fs.rmSync(profileDir, { recursive: true, force: true });
      fs.rmSync(extensionPath, { recursive: true, force: true });
    },
  };
}

export async function openPopup(extensionId: string, context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.setViewportSize({ width: 440, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  return page;
}

export async function connectWithToken(
  popup: Page,
  serverUrl: string,
  token = 'e2e-token',
): Promise<void> {
  await popup.getByLabel('Server URL').fill(serverUrl);
  await popup.getByLabel('Access token', { exact: true }).fill(token);
  await popup.getByRole('button', { name: 'Connect to Linkwarden' }).click();
  await expect(
    popup.getByRole('heading', { name: 'All bookmarks' }),
  ).toBeVisible();
}

export async function setupE2E(): Promise<E2EContext> {
  const server = await startMockServer();
  const ext = await launchExtension();
  const popup = await openPopup(ext.extensionId, ext.context);
  return {
    ...ext,
    popup,
    serverUrl: server.url,
    state: server.state,
    cleanup: async () => {
      await ext.cleanup();
      await server.close();
    },
  };
}
