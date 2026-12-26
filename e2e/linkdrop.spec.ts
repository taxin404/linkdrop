import { test, expect } from '@playwright/test';
import {
  connectWithToken,
  setupE2E,
  type E2EContext,
} from './helpers';
import { readFileSync } from 'node:fs';

let ctx: E2EContext;

test.beforeEach(async () => {
  ctx = await setupE2E();
});

test.afterEach(async () => {
  await ctx?.cleanup();
});

test('connects with an access token, loads real server data, searches, filters, sorts, switches layout and persists theme', async () => {
  const { popup, serverUrl, state } = ctx;
  await connectWithToken(popup, serverUrl);

  // First page shows the newest bookmarks; pagination loads the rest.
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toBeVisible();
  await expect(popup.locator('article[aria-label="Figma Community"]')).toBeVisible();
  const loadMore = popup.getByRole('button', { name: 'Load more bookmarks' });
  if (await loadMore.isVisible().catch(() => false)) {
    await loadMore.click();
  }
  await expect(
    popup.locator('article[aria-label="Rust Programming Language"]'),
  ).toBeVisible();
  expect(
    state.requests.some(
      (r) => r.path === '/api/v1/search' && r.query.includes('cursor='),
    ),
  ).toBe(true);

  // Thumbnails are fetched with the auth header (mock returns 401 otherwise).
  await expect(popup.locator('article[aria-label="Linkwarden Docs"] img[src^="blob:"]')).toBeVisible();
  expect(
    state.requests.some(
      (r) =>
        r.path === '/api/v1/archives/4' &&
        r.authorization === 'Bearer e2e-token',
    ),
  ).toBe(true);

  // Server-side search.
  await popup.getByLabel('Search bookmarks').fill('Rust');
  await expect(
    popup.locator('article[aria-label="Rust Programming Language"]'),
  ).toBeVisible();
  await expect(
    popup.locator('article[aria-label="Linkwarden Docs"]'),
  ).toHaveCount(0);
  expect(
    state.requests.some(
      (r) => r.path === '/api/v1/search' && r.query.includes('searchQueryString=Rust'),
    ),
  ).toBe(true);

  // Empty search state.
  await popup.getByLabel('Search bookmarks').fill('zzz-no-match');
  await expect(popup.getByText('No bookmarks match your search')).toBeVisible();
  await popup.getByRole('button', { name: 'Clear search & filters' }).click();
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toBeVisible();

  // Collection filter.
  await popup.getByLabel('Filter by collection').selectOption('3');
  await expect(popup.locator('article[aria-label="Figma Community"]')).toBeVisible();
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toHaveCount(0);
  await popup.getByLabel('Filter by collection').selectOption('');
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toBeVisible();

  // Tag filter.
  await popup.getByLabel('Filter by tag').selectOption({ label: '#react' });
  await expect(popup.locator('article[aria-label="MDN Web Docs"]')).toBeVisible();
  await expect(
    popup.locator('article[aria-label="Rust Programming Language"]'),
  ).toHaveCount(0);
  await popup.getByLabel('Filter by tag').selectOption('');

  // Sorting: rust card is loaded again via filter reset; ensure all loaded and sort A-Z.
  const loadMore2 = popup.getByRole('button', { name: 'Load more bookmarks' });
  if (await loadMore2.isVisible().catch(() => false)) await loadMore2.click();
  await popup.getByLabel('Sort bookmarks').selectOption('2');
  await expect
    .poll(async () =>
      popup.locator('article').evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute('aria-label')),
      ),
    )
    .toEqual([
      'Figma Community',
      'Linkwarden Docs',
      'MDN Web Docs',
      'Rust Programming Language',
    ]);

  // Layout toggle persists.
  await popup.getByRole('button', { name: 'Switch to list view' }).click();
  await expect(
    popup.getByRole('button', { name: 'Switch to grid view' }),
  ).toBeVisible();

  // Theme setting applies and persists in extension storage.
  await popup.getByRole('button', { name: 'Settings' }).click();
  await expect(popup.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await popup.getByRole('button', { name: 'Dark' }).click();
  await expect(popup.locator('html')).toHaveClass(/dark/);
  const stored = await popup.evaluate(async () => {
    return (globalThis as any).chrome.storage.local.get('linkdrop.preferences');
  });
  expect((stored['linkdrop.preferences'] as { theme: string }).theme).toBe('dark');
  expect((stored['linkdrop.preferences'] as { layout: string }).layout).toBe('list');

  // Reload keeps the connection and preferences.
  await popup.reload();
  await expect(
    popup.getByRole('heading', { name: 'Settings' }),
  ).toBeVisible();
  await expect(popup.locator('html')).toHaveClass(/dark/);
});

test('creates and edits collections, preserves sharing members, and manages tags', async () => {
  const { popup, serverUrl, state } = ctx;
  await connectWithToken(popup, serverUrl);

  await popup.getByRole('button', { name: 'Collections' }).click();
  await expect(popup.getByRole('heading', { name: 'Collections' })).toBeVisible();

  // Create nested collection.
  await popup.getByRole('button', { name: 'New' }).click();
  await expect(popup.getByRole('dialog', { name: 'New collection' })).toBeVisible();
  await popup.getByLabel('Name').fill('Reading');
  await popup.getByLabel('Description').fill('Things to read');
  await popup.getByLabel('Parent collection').selectOption({ label: 'Work' });
  await popup.getByRole('button', { name: 'Create collection' }).click();
  await expect(popup.getByText('Reading', { exact: true })).toBeVisible();
  const created = state.collections.find((c) => c.name === 'Reading');
  expect(created?.parentId).toBe(2);
  expect(created?.description).toBe('Things to read');

  // Edit shared collection; members must be preserved by fetching first.
  await popup.getByRole('button', { name: 'Actions for collection Shared' }).click();
  await popup.getByRole('menuitem', { name: 'Edit collection' }).click();
  const editDialog = popup.getByRole('dialog', { name: 'Edit collection' });
  await expect(editDialog).toBeVisible();
  await popup.getByLabel('Name').fill('Team Shared');
  await popup.getByRole('button', { name: 'Save changes' }).click();
  await expect(popup.getByText('Team Shared', { exact: true })).toBeVisible();
  const shared = state.collections.find((c) => c.id === 4);
  expect(shared?.name).toBe('Team Shared');
  expect(shared?.members).toEqual([
    { userId: 2, canCreate: true, canUpdate: true, canDelete: false },
  ]);

  // Delete nested collection with confirmation.
  await popup.getByRole('button', { name: 'Actions for collection Reading' }).click();
  await popup.getByRole('menuitem', { name: 'Delete collection' }).click();
  await popup.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(popup.getByText('Reading', { exact: true })).toHaveCount(0);

  // Tags management: create, rename, delete.
  await popup.getByRole('button', { name: 'Tags', exact: true }).click();
  await expect(popup.getByRole('heading', { name: 'Tags' })).toBeVisible();
  await popup.getByLabel('New tag name').fill('e2e-tag');
  await popup.getByRole('button', { name: 'Add' }).click();
  await expect(popup.getByText('e2e-tag', { exact: true })).toBeVisible();
  expect(state.tags.some((t) => t.name === 'e2e-tag')).toBe(true);

  await popup.getByRole('button', { name: 'Actions for tag e2e-tag' }).click();
  await popup.getByRole('menuitem', { name: 'Rename' }).click();
  const renameInput = popup.locator('#rename-tag-input');
  await renameInput.fill('e2e-renamed');
  await popup.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(popup.getByText('e2e-renamed', { exact: true })).toBeVisible();

  await popup.getByRole('button', { name: 'Actions for tag e2e-renamed' }).click();
  await popup.getByRole('menuitem', { name: 'Delete' }).click();
  await popup.getByRole('button', { name: 'Delete tag' }).click();
  await expect(popup.getByText('e2e-renamed', { exact: true })).toHaveCount(0);
  expect(state.tags.some((t) => t.name === 'e2e-renamed')).toBe(false);
});

test('quick saves a real tab with metadata, blocks duplicates with edit/manage options, edits, favourites and deletes a bookmark', async () => {
  const { context, popup, serverUrl, state } = ctx;
  const fixture = await context.newPage();
  await fixture.goto(`${serverUrl}/fixture`);
  // Make the popup a tab after the fixture so the fixture is the active web tab.
  await popup.bringToFront();

  await connectWithToken(popup, serverUrl);

  await popup.getByRole('button', { name: 'Save', exact: true }).click();
  const quick = popup.getByRole('dialog', { name: 'Quick save' });
  await expect(quick).toBeVisible();
  await expect(popup.locator('#quick-title')).toHaveValue('Fixture Article');
  await expect(popup.locator('#quick-description')).toHaveValue(
    'Fixture page description for quick save tests.',
  );
  await popup.locator('#quick-collection').selectOption({ label: 'Inbox' });
  await popup.locator('#quick-tags').fill('saved');
  await popup.locator('#quick-tags').press('Enter');
  await expect(popup.getByText('saved', { exact: true })).toBeVisible();
  await popup.getByRole('button', { name: 'Save bookmark' }).click();
  await expect(popup.getByText('Saved to Linkwarden').first()).toBeVisible();
  await expect(quick).toBeHidden();
  await expect(
    popup.locator('article[aria-label="Fixture Article"]'),
  ).toBeVisible();
  const saved = state.links.find((l) => l.name === 'Fixture Article');
  expect(saved).toBeTruthy();
  expect(saved?.description).toBe('Fixture page description for quick save tests.');
  expect(saved?.collectionId).toBe(1);
  expect(saved?.tagIds.length).toBe(1);

  // Duplicate detection offers open/edit/save copy instead of silently duplicating.
  await popup.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(quick).toBeVisible();
  await popup.getByRole('button', { name: 'Save bookmark' }).click();
  await expect(popup.getByText('This URL is already in your library')).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Open existing' })).toBeVisible();
  await popup.getByRole('button', { name: 'Edit existing' }).click();
  const editor = popup.getByRole('dialog', { name: 'Edit bookmark' });
  await expect(editor).toBeVisible();
  await expect(popup.locator('#edit-title')).toHaveValue('Fixture Article');
  await popup.locator('#edit-title').fill('Fixture Article Edited');
  await popup.getByRole('button', { name: 'Save changes' }).click();
  await expect(popup.getByText('Bookmark updated').first()).toBeVisible();
  await expect(
    popup.locator('article[aria-label="Fixture Article Edited"]'),
  ).toBeVisible();
  expect(state.links.find((l) => l.id === saved!.id)?.name).toBe(
    'Fixture Article Edited',
  );

  // Favourite toggle adds to the Favourites view and removes from it.
  const card = popup.locator('article[aria-label="Fixture Article Edited"]');
  await card.hover();
  await card.getByRole('button', { name: 'Add to favourites' }).click();
  await expect(popup.getByText('Added to favourites').first()).toBeVisible();
  expect(state.links.find((l) => l.id === saved!.id)?.pinned).toBe(true);
  await popup.getByRole('button', { name: 'Favourites', exact: true }).click();
  await expect(
    popup.locator('article[aria-label="Fixture Article Edited"]'),
  ).toBeVisible();
  const favCard = popup.locator('article[aria-label="Fixture Article Edited"]');
  await favCard.hover();
  await favCard.getByRole('button', { name: 'Remove from favourites' }).click();
  await expect(popup.getByText('Removed from favourites').first()).toBeVisible();
  await expect(
    popup.locator('article[aria-label="Fixture Article Edited"]'),
  ).toHaveCount(0);

  // Delete from the library with confirmation.
  await popup.getByRole('button', { name: 'Library', exact: true }).click();
  const libraryCard = popup.locator('article[aria-label="Fixture Article Edited"]');
  await expect(libraryCard).toBeVisible();
  await libraryCard.getByRole('button', { name: 'Bookmark actions' }).click();
  await popup.getByRole('menuitem', { name: 'Delete' }).click();
  await popup.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(popup.getByText('Bookmark deleted').first()).toBeVisible();
  await expect(libraryCard).toHaveCount(0);
  expect(state.links.some((l) => l.id === saved!.id)).toBe(false);
});

test('bulk actions add/remove tags, move, favourite and delete with clear outcomes', async () => {
  const { popup, serverUrl, state } = ctx;
  await connectWithToken(popup, serverUrl);
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toBeVisible();
  const loadMore = popup.getByRole('button', { name: 'Load more bookmarks' });
  if (await loadMore.isVisible().catch(() => false)) await loadMore.click();
  await expect(popup.locator('article[aria-label="Figma Community"]')).toBeVisible();

  const enterSelection = async () => {
    const btn = popup.getByRole('button', { name: 'Select bookmarks' });
    if ((await btn.getAttribute('title')) !== 'Selection mode on') {
      await btn.click();
    }
  };

  // Bulk add tags.
  await enterSelection();
  await popup.locator('article[aria-label="Linkwarden Docs"]').click();
  await popup.locator('article[aria-label="Figma Community"]').click();
  await expect(popup.getByText('2 selected')).toBeVisible();
  await popup.getByRole('button', { name: 'Add tags' }).click();
  const addDialog = popup.getByRole('dialog', { name: 'Add tags' });
  await addDialog.locator('#bulk-add-tags').fill('bulk-tag');
  await addDialog.locator('#bulk-add-tags').press('Enter');
  await addDialog.getByRole('button', { name: 'Add tags' }).click();
  await expect(popup.getByText('Tagged 2 bookmarks').first()).toBeVisible();
  const bulkTag = state.tags.find((t) => t.name === 'bulk-tag');
  expect(bulkTag).toBeTruthy();
  expect(
    state.links.find((l) => l.id === 4)?.tagIds.includes(bulkTag!.id),
  ).toBe(true);
  expect(
    state.links.find((l) => l.id === 3)?.tagIds.includes(bulkTag!.id),
  ).toBe(true);

  // Bulk remove tag (individual full PUTs with partial-failure-safe results).
  await enterSelection();
  await popup.locator('article[aria-label="Linkwarden Docs"]').click();
  await popup.locator('article[aria-label="Figma Community"]').click();
  await popup.getByRole('button', { name: 'Remove tag' }).click();
  const removeDialog = popup.getByRole('dialog', { name: 'Remove tag' });
  await removeDialog.getByLabel('Tag').selectOption({ label: 'bulk-tag' });
  await removeDialog.getByRole('button', { name: 'Remove tag' }).click();
  await expect(
    popup.getByText('Removed “bulk-tag” from 2 bookmarks.').first(),
  ).toBeVisible();
  expect(
    state.links.find((l) => l.id === 4)?.tagIds.includes(bulkTag!.id),
  ).toBe(false);

  // Bulk move to a collection.
  await enterSelection();
  await popup.locator('article[aria-label="Figma Community"]').click();
  await popup.getByRole('button', { name: 'Move to collection' }).click();
  const moveDialog = popup.getByRole('dialog', { name: 'Move bookmarks' });
  await moveDialog.getByLabel('Destination collection').selectOption({ label: 'Inbox' });
  await moveDialog.getByRole('button', { name: 'Move' }).click();
  await expect(popup.getByText('Moved 1 bookmark.').first()).toBeVisible();
  expect(state.links.find((l) => l.id === 3)?.collectionId).toBe(1);

  // Bulk favourite.
  await enterSelection();
  await popup.locator('article[aria-label="MDN Web Docs"]').click();
  await popup.getByRole('button', { name: 'Favourite actions' }).click();
  await popup.getByRole('menuitem', { name: 'Add to favourites' }).click();
  await expect(
    popup.getByText('Added 1 bookmark to favourites.').first(),
  ).toBeVisible();
  expect(state.links.find((l) => l.id === 2)?.pinned).toBe(true);

  // Bulk delete.
  await enterSelection();
  await popup.locator('article[aria-label="Figma Community"]').click();
  await popup.locator('article[aria-label="MDN Web Docs"]').click();
  await popup.getByRole('button', { name: 'Delete selected' }).click();
  await popup.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(popup.getByText('Deleted 2 bookmarks.').first()).toBeVisible();
  await expect(popup.locator('article[aria-label="Figma Community"]')).toHaveCount(0);
  await expect(popup.locator('article[aria-label="MDN Web Docs"]')).toHaveCount(0);
});

test('handles auth failures, reconnects with username/password session auth, and disconnects', async () => {
  const { popup, serverUrl, state } = ctx;
  await connectWithToken(popup, serverUrl);
  await expect(popup.locator('article[aria-label="Linkwarden Docs"]')).toBeVisible();

  // Force 401 from the server and refresh.
  state.rejectAuth = true;
  await popup.getByRole('button', { name: 'Refresh from Linkwarden' }).click();
  await expect(popup.getByText(/invalid or expired/i)).toBeVisible();
  await popup.getByRole('button', { name: 'Open Settings' }).click();
  await expect(popup.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await popup.getByRole('button', { name: 'Test connection' }).click();
  await expect(popup.getByText('Connection test failed').first()).toBeVisible();

  // Reconnect via username/password exchange; only the returned session token is stored.
  state.rejectAuth = false;
  await popup.getByRole('button', { name: 'Reconnect' }).click();
  await expect(popup.getByText('Connect to Linkwarden', { exact: true })).toBeVisible();
  await expect(popup.getByLabel('Server URL')).toHaveValue(serverUrl);
  await popup.getByRole('button', { name: /Username & password/ }).click();
  await popup.getByLabel('Username').fill('e2e');
  await popup.getByLabel('Password', { exact: true }).fill('password123');
  await popup.getByRole('button', { name: 'Connect to Linkwarden' }).click();
  await expect(popup.getByText('App session token')).toBeVisible();
  await popup.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(popup.getByRole('heading', { name: 'All bookmarks' })).toBeVisible();
  const sessionRequest = state.requests.find(
    (r) => r.method === 'POST' && r.path === '/api/v1/session',
  );
  expect(sessionRequest?.body).toMatchObject({
    username: 'e2e',
    password: 'password123',
    sessionName: 'Linkdrop Browser Extension',
  });
  const stored = await popup.evaluate(async () =>
    (globalThis as any).chrome.storage.local.get('linkdrop.connection'),
  );
  const connection = stored['linkdrop.connection'] as {
    token: string;
    authMethod: string;
  };
  expect(connection.authMethod).toBe('session');
  expect(connection.token).toBe('e2e-session-token');
  expect(JSON.stringify(stored)).not.toContain('password123');

  // Disconnect revokes the app session and returns to the connect screen.
  await popup.getByRole('button', { name: 'Settings' }).click();
  await popup.getByRole('button', { name: 'Disconnect' }).click();
  await popup.getByRole('dialog', { name: 'Disconnect Linkwarden?' }).getByRole('button', { name: 'Disconnect' }).click();
  await expect(popup.getByText('Connect to Linkwarden', { exact: true })).toBeVisible();
  expect(state.sessionRevoked).toBe(true);
  const after = await popup.evaluate(async () =>
    (globalThis as any).chrome.storage.local.get('linkdrop.connection'),
  );
  expect(after['linkdrop.connection']).toBeUndefined();
});

test('manifest is MV3 for Chromium and security settings are sane', async () => {
  const manifest = JSON.parse(
    readFileSync(`${ctx.extensionPath}/manifest.json`, 'utf-8'),
  );
  expect(manifest.manifest_version).toBe(3);
  expect(manifest.content_security_policy.extension_pages).toContain(
    "script-src 'self'",
  );
  expect(manifest.content_security_policy.extension_pages).not.toContain(
    'unsafe-eval',
  );
  expect(manifest.permissions).not.toContain('<all_urls>');
});
