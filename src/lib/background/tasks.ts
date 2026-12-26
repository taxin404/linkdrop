import type { ApiClient } from '@/lib/api/client';
import { getErrorMessage, isApiError } from '@/lib/api/errors';
import {
  createLink,
  findDuplicateLink,
  type CreateLinkInput,
} from '@/lib/api/links';
import { cleanTagNames } from '@/lib/utils/links';
import {
  isSaveableUrl,
  normalizeUrlForComparison,
} from '@/lib/validation/url';
import type { Link, Preferences } from '@/types';

export interface ContextMenuItem {
  id: string;
  title: string;
  contexts: Array<'page' | 'link' | 'image' | 'action'>;
}

/**
 * Linkwarden v2.18 has no standalone notes API, so "save selected text as a
 * note" is intentionally omitted. Saving an image saves its URL as a bookmark,
 * which Linkwarden detects and preserves as an image link.
 */
export const CONTEXT_MENUS: ContextMenuItem[] = [
  { id: 'linkdrop-save-page', title: 'Save this page', contexts: ['page'] },
  { id: 'linkdrop-save-link', title: 'Save this link', contexts: ['link'] },
  { id: 'linkdrop-save-image', title: 'Save this image', contexts: ['image'] },
  {
    id: 'linkdrop-save-tabs',
    title: 'Save all tabs in this window',
    contexts: ['page'],
  },
  { id: 'linkdrop-open', title: 'Open Linkdrop', contexts: ['page', 'action'] },
];

export function buildDefaultLinkInput(
  preferences: Pick<Preferences, 'defaultCollectionId' | 'defaultTags'>,
  item: { url: string; title?: string; description?: string },
): CreateLinkInput {
  const input: CreateLinkInput = {
    url: item.url.trim(),
    name: item.title?.trim() || undefined,
    description: item.description?.trim() || undefined,
    collectionId: preferences.defaultCollectionId ?? null,
    tags: cleanTagNames(preferences.defaultTags),
  };
  return input;
}

export type SaveUrlOutcome =
  | { status: 'saved'; link?: Link }
  | { status: 'duplicate'; link?: Link }
  | { status: 'failed'; error: string };

export async function saveUrlTask(input: {
  client: ApiClient;
  preferences: Preferences;
  url: string;
  title?: string;
  description?: string;
}): Promise<SaveUrlOutcome> {
  const { client, preferences, url, title, description } = input;
  if (!isSaveableUrl(url)) {
    return { status: 'failed', error: 'Unsupported URL.' };
  }

  if (preferences.duplicateDetection) {
    try {
      const existing = await findDuplicateLink(client, url);
      if (existing) return { status: 'duplicate', link: existing };
    } catch (error) {
      return { status: 'failed', error: getErrorMessage(error) };
    }
  }

  try {
    const link = await createLink(
      client,
      buildDefaultLinkInput(preferences, { url, title, description }),
    );
    return { status: 'saved', link };
  } catch (error) {
    if (isApiError(error) && (error.kind === 'conflict' || error.status === 409)) {
      return { status: 'duplicate' };
    }
    return { status: 'failed', error: getErrorMessage(error) };
  }
}

export interface SaveTabsOutcome {
  saved: number;
  duplicates: number;
  failed: number;
  total: number;
  errors: string[];
}

export async function saveTabsTask(input: {
  client: ApiClient;
  preferences: Preferences;
  tabs: Array<{ url?: string; title?: string }>;
}): Promise<SaveTabsOutcome> {
  const outcome: SaveTabsOutcome = {
    saved: 0,
    duplicates: 0,
    failed: 0,
    total: 0,
    errors: [],
  };
  const seen = new Set<string>();

  for (const tab of input.tabs) {
    if (!isSaveableUrl(tab.url)) continue;
    const url = tab.url as string;
    outcome.total++;
    const key = normalizeUrlForComparison(url);
    if (seen.has(key)) {
      outcome.duplicates++;
      continue;
    }
    seen.add(key);
    const result = await saveUrlTask({
      client: input.client,
      preferences: input.preferences,
      url,
      title: tab.title,
    });
    if (result.status === 'saved') outcome.saved++;
    else if (result.status === 'duplicate') outcome.duplicates++;
    else {
      outcome.failed++;
      if (outcome.errors.length < 3) outcome.errors.push(result.error);
    }
  }
  return outcome;
}
