import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { ApiClient } from '@/lib/api/client';
import { getErrorMessage } from '@/lib/api/errors';
import {
  CONTEXT_MENUS,
  saveTabsTask,
  saveUrlTask,
  type SaveTabsOutcome,
} from '@/lib/background/tasks';
import {
  filterSavableTabs,
  type TabLike,
} from '@/lib/browser/tabs';
import {
  loadConnection,
  loadPreferences,
  savePendingIntent,
} from '@/lib/storage/storage';
import { isSaveableUrl } from '@/lib/validation/url';
import type { Preferences } from '@/types';

interface ActionLike {
  setBadgeText?: (details: { text: string }) => Promise<void> | void;
  setBadgeBackgroundColor?: (details: { color: string }) => Promise<void> | void;
  setTitle?: (details: { title: string }) => Promise<void> | void;
  openPopup?: () => Promise<void> | void;
}

interface BrowserLike {
  action?: ActionLike;
  browserAction?: ActionLike;
}

function getAction(): ActionLike | null {
  const root = browser as unknown as BrowserLike;
  return root.action ?? root.browserAction ?? null;
}

let badgeTimer: ReturnType<typeof setTimeout> | null = null;

async function setBadge(text: string, color: string, title: string) {
  const action = getAction();
  if (!action) return;
  try {
    await action.setBadgeText?.({ text });
    await action.setBadgeBackgroundColor?.({ color });
    await action.setTitle?.({ title });
  } catch {
    // Badge feedback is best-effort.
  }
  if (badgeTimer) clearTimeout(badgeTimer);
  if (text) {
    badgeTimer = setTimeout(() => {
      void clearBadge();
    }, 6000);
  }
}

async function clearBadge() {
  const action = getAction();
  if (!action) return;
  try {
    await action.setBadgeText?.({ text: '' });
    await action.setTitle?.({ title: 'Open Linkdrop' });
  } catch {
    // Ignore.
  }
}

async function openPopupOrTab(intent?: 'quick-save' | 'focus-search'): Promise<boolean> {
  if (intent) {
    await savePendingIntent({ type: intent, createdAt: Date.now() });
  }
  const action = getAction();
  if (action?.openPopup) {
    try {
      await action.openPopup();
      return true;
    } catch {
      // Fall through to opening the popup as a regular tab.
    }
  }
  try {
    const runtime = browser.runtime as unknown as {
      getURL: (path: string) => string;
    };
    await browser.tabs.create({ url: runtime.getURL('/popup.html') });
    return false;
  } catch {
    return false;
  }
}

async function activeTab(): Promise<TabLike | null> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return (tabs[0] as TabLike | undefined) ?? null;
}

async function showOutcome(
  outcome: Awaited<ReturnType<typeof saveUrlTask>>,
  label: string,
) {
  if (outcome.status === 'saved') {
    await setBadge('✓', '#10b981', `Saved to Linkwarden: ${label}`);
  } else if (outcome.status === 'duplicate') {
    await setBadge('•', '#f59e0b', `Already saved in Linkwarden: ${label}`);
  } else {
    await setBadge('!', '#ef4444', `Could not save: ${outcome.error}`);
  }
}

async function saveCurrentPageInstant(tab: TabLike) {
  const connection = await loadConnection();
  if (!connection) {
    await openPopupOrTab();
    return;
  }
  if (!isSaveableUrl(tab.url)) {
    await setBadge('!', '#f59e0b', 'This page cannot be saved.');
    return;
  }
  const preferences = await loadPreferences();
  const client = new ApiClient({
    baseUrl: connection.serverUrl,
    token: connection.token,
  });
  const outcome = await saveUrlTask({
    client,
    preferences,
    url: tab.url as string,
    title: tab.title,
  });
  await showOutcome(outcome, tab.title || (tab.url as string));
}

async function handleMenuClick(
  info: {
    menuItemId: string | number;
    pageUrl?: string;
    linkUrl?: string;
    srcUrl?: string;
  },
  tab?: TabLike,
) {
  const id = String(info.menuItemId);
  if (id === 'linkdrop-open') {
    await openPopupOrTab();
    return;
  }

  const connection = await loadConnection();
  if (!connection) {
    await setBadge('!', '#ef4444', 'Connect Linkwarden in Linkdrop first.');
    await openPopupOrTab();
    return;
  }

  const preferences = await loadPreferences();
  const client = new ApiClient({
    baseUrl: connection.serverUrl,
    token: connection.token,
  });

  if (id === 'linkdrop-save-tabs') {
    const tabs = await browser.tabs.query({ currentWindow: true });
    const savable = filterSavableTabs(tabs as TabLike[]);
    const outcome: SaveTabsOutcome = await saveTabsTask({
      client,
      preferences,
      tabs: savable,
    });
    if (outcome.failed > 0 && outcome.saved === 0) {
      await setBadge(
        '!',
        '#ef4444',
        `Could not save tabs. ${outcome.errors[0] ?? ''}`.trim(),
      );
    } else {
      const parts = [
        `${outcome.saved} saved`,
        outcome.duplicates ? `${outcome.duplicates} already saved` : '',
        outcome.failed ? `${outcome.failed} failed` : '',
      ].filter(Boolean);
      await setBadge(
        outcome.failed > 0 ? '!' : String(outcome.saved),
        outcome.failed > 0 ? '#f59e0b' : '#10b981',
        `Linkdrop: ${parts.join(', ')}`,
      );
    }
    return;
  }

  let url: string | undefined;
  let title: string | undefined;
  if (id === 'linkdrop-save-page') {
    url = info.pageUrl ?? tab?.url;
    title = tab?.title;
  } else if (id === 'linkdrop-save-link') {
    url = info.linkUrl ?? info.pageUrl;
    title = undefined;
  } else if (id === 'linkdrop-save-image') {
    url = info.srcUrl;
    title = tab?.title ? `${tab.title} (image)` : undefined;
  }

  if (!isSaveableUrl(url)) {
    await setBadge('!', '#f59e0b', 'This item cannot be saved.');
    return;
  }
  const outcome = await saveUrlTask({
    client,
    preferences: preferences as Preferences,
    url: url as string,
    title,
  });
  await showOutcome(outcome, title || (url as string));
}

async function setupContextMenus() {
  try {
    await Promise.resolve(browser.contextMenus.removeAll());
  } catch {
    // Ignore removal errors on first install.
  }
  for (const item of CONTEXT_MENUS) {
    try {
      browser.contextMenus.create({
        id: item.id,
        title: item.title,
        contexts: item.contexts as unknown as ['page'],
      });
    } catch {
      // Ignore duplicate menu creation errors.
    }
  }
}

async function captureActiveTab(): Promise<string> {
  const tab = await activeTab();
  if (!tab?.id || tab.windowId == null) {
    throw new Error('No active tab is available to capture.');
  }
  return browser.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
}

export default defineBackground({
  persistent: false,
  main: () => {
  browser.runtime.onInstalled.addListener(() => {
    void setupContextMenus();
  });
  browser.runtime.onStartup?.addListener(() => {
    void setupContextMenus();
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    void handleMenuClick(
      {
        menuItemId: info.menuItemId,
        pageUrl: info.pageUrl,
        linkUrl: info.linkUrl,
        srcUrl: info.srcUrl,
      },
      tab as TabLike | undefined,
    ).catch(async (error) => {
      await setBadge('!', '#ef4444', `Linkdrop error: ${getErrorMessage(error)}`);
    });
  });

  browser.commands.onCommand.addListener((command) => {
    void (async () => {
      if (command === 'focus-search') {
        await openPopupOrTab('focus-search');
      } else if (command === 'quick-save-page') {
        const opened = await openPopupOrTab('quick-save');
        if (!opened) {
          // Could not open the popup (older browser): save immediately instead.
          const tab = await activeTab();
          if (tab) await saveCurrentPageInstant(tab);
        }
      }
    })().catch(async (error) => {
      await setBadge('!', '#ef4444', `Linkdrop error: ${getErrorMessage(error)}`);
    });
  });

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const data = message as { type?: string } | undefined;
    if (data?.type === 'CAPTURE_ACTIVE_TAB') {
      captureActiveTab()
        .then((result) => sendResponse({ ok: true, data: result }))
        .catch((error) => sendResponse({ ok: false, error: getErrorMessage(error) }));
      return true;
    }
    if (data?.type === 'CLEAR_BADGE') {
      clearBadge()
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: true }));
      return true;
    }
    return undefined;
  });
  },
});
