import { formatDomain, isSaveableUrl } from '@/lib/validation/url';

export interface TabLike {
  id?: number;
  url?: string;
  title?: string;
  windowId?: number;
  active?: boolean;
}

export interface SavableTab {
  id: number;
  url: string;
  title: string;
  windowId?: number;
}

export interface QuickSavePrefill {
  url: string;
  title: string;
  description: string;
  collectionId: number | null;
  tags: string[];
}

export function filterSavableTabs(tabs: TabLike[]): SavableTab[] {
  const result: SavableTab[] = [];
  for (const tab of tabs) {
    if (tab.id == null || !isSaveableUrl(tab.url)) continue;
    const url = tab.url as string;
    result.push({
      id: tab.id,
      url,
      title: tab.title?.trim() || formatDomain(url),
      windowId: tab.windowId,
    });
  }
  return result;
}

export interface PrefillDefaults {
  description?: string;
  defaultCollectionId?: number | null;
  defaultTags?: string[];
}

export function tabToPrefill(
  tab: { url: string; title?: string },
  defaults: PrefillDefaults = {},
): QuickSavePrefill {
  return {
    url: tab.url,
    title: tab.title?.trim() || formatDomain(tab.url),
    description: defaults.description?.trim() || '',
    collectionId: defaults.defaultCollectionId ?? null,
    tags: defaults.defaultTags ? [...defaults.defaultTags] : [],
  };
}

export async function getActiveTab(): Promise<TabLike | null> {
  const { browser } = await import('wxt/browser');
  const runtime = browser.runtime as unknown as {
    getURL: (path: string) => string;
  };
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const active = (tabs[0] as TabLike | undefined) ?? null;
  if (!active) return null;
  // When the popup is opened as a normal tab (for example after a command
  // fallback), the popup tab itself is active. Use the most recent web tab in
  // that window instead so quick save still targets a real page.
  const popupUrl = runtime.getURL('/popup.html');
  const optionsUrl = runtime.getURL('/options.html');
  if (active.url === popupUrl || active.url === optionsUrl) {
    const all = (await browser.tabs.query({ currentWindow: true })) as TabLike[];
    const webTabs = all.filter(
      (tab) =>
        tab.id != null &&
        tab.id !== active.id &&
        isSaveableUrl(tab.url),
    );
    return webTabs[webTabs.length - 1] ?? active;
  }
  return active;
}

export async function getSavableTabsInCurrentWindow(): Promise<SavableTab[]> {
  const { browser } = await import('wxt/browser');
  const tabs = await browser.tabs.query({ currentWindow: true });
  return filterSavableTabs(tabs as TabLike[]);
}

/**
 * Reads basic page metadata from the active tab. Fails softly on restricted
 * pages or when the browser refuses script injection.
 */
export async function readPageDescription(tabId: number): Promise<string> {
  try {
    const { browser } = await import('wxt/browser');
    const results = await browser.scripting.executeScript({
      target: { tabId },
      func: () => {
        const meta = (selector: string) =>
          document.querySelector<HTMLMetaElement>(selector)?.content?.trim() ??
          '';
        return (
          meta('meta[name="description"]') ||
          meta('meta[property="og:description"]') ||
          meta('meta[name="twitter:description"]') ||
          ''
        );
      },
    });
    const result = results?.[0]?.result;
    return typeof result === 'string' ? result.slice(0, 2048) : '';
  } catch {
    return '';
  }
}

export async function captureActiveTabPng(): Promise<string> {
  const { browser } = await import('wxt/browser');
  const response = (await browser.runtime.sendMessage({
    type: 'CAPTURE_ACTIVE_TAB',
  })) as { ok?: boolean; data?: string; error?: string } | undefined;
  if (!response?.ok || typeof response.data !== 'string') {
    throw new Error(response?.error || 'Could not capture the active tab.');
  }
  return response.data;
}

export async function clearActionBadge(): Promise<void> {
  try {
    const { browser } = await import('wxt/browser');
    await browser.runtime.sendMessage({ type: 'CLEAR_BADGE' });
  } catch {
    // Best effort only.
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [meta = '', encoded = ''] = dataUrl.split(',', 2);
  const mimeType = meta.match(/^data:(.*?)(;base64)?$/)?.[1] || 'image/png';
  if (meta.includes(';base64')) {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mimeType });
  }
  return new Blob([decodeURIComponent(encoded)], { type: mimeType });
}

export async function openExternalUrl(url: string): Promise<void> {
  const { browser } = await import('wxt/browser');
  await browser.tabs.create({ url });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function openBookmarkInNewTab(url: string): Promise<void> {
  const { browser } = await import('wxt/browser');
  await browser.tabs.create({ url });
}

export async function openBookmarkInCurrentTab(url: string): Promise<void> {
  const { browser } = await import('wxt/browser');
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0] as TabLike | undefined;
  if (tab?.id != null) {
    await browser.tabs.update(tab.id, { url });
  } else {
    await browser.tabs.create({ url });
  }
}
