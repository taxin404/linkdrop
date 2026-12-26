import { describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/lib/api/client';
import { DEFAULT_PREFERENCES } from '@/types';
import {
  CONTEXT_MENUS,
  buildDefaultLinkInput,
  saveTabsTask,
  saveUrlTask,
} from '@/lib/background/tasks';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const serverLink = {
  id: 1,
  name: 'Saved',
  url: 'https://example.com',
  description: '',
  type: 'url',
  collectionId: 1,
  collection: { id: 1, name: 'Inbox', ownerId: 1 },
  tags: [],
  pinnedBy: [],
};

function clientWith(responses: Array<() => Response>) {
  let i = 0;
  const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const next = responses[i++];
    if (!next) throw new Error('unexpected fetch');
    return next();
  });
  return {
    client: new ApiClient({ baseUrl: 'https://lw.example', token: 't', fetchImpl }),
    fetchImpl,
  };
}

describe('background tasks', () => {
  it('registers the required context menus and no unsupported note item', () => {
    const titles = CONTEXT_MENUS.map((m) => m.title);
    expect(titles).toEqual(
      expect.arrayContaining([
        'Save this page',
        'Save this link',
        'Save this image',
        'Save all tabs in this window',
        'Open Linkdrop',
      ]),
    );
    expect(titles.join(' ').toLowerCase()).not.toContain('note');
    expect(CONTEXT_MENUS.find((m) => m.id === 'linkdrop-save-link')!.contexts).toEqual([
      'link',
    ]);
    expect(CONTEXT_MENUS.find((m) => m.id === 'linkdrop-save-image')!.contexts).toEqual([
      'image',
    ]);
  });

  it('builds default link input from preferences', () => {
    expect(
      buildDefaultLinkInput(
        {
          ...DEFAULT_PREFERENCES,
          defaultCollectionId: 12,
          defaultTags: ['read', 'news', 'Read'],
        },
        { url: 'https://example.com/a', title: ' Example ', description: '  Hi  ' },
      ),
    ).toEqual({
      url: 'https://example.com/a',
      name: 'Example',
      description: 'Hi',
      collectionId: 12,
      tags: ['read', 'news'],
    });
  });

  it('rejects browser-internal URLs without calling the API', async () => {
    const { client, fetchImpl } = clientWith([]);
    const outcome = await saveUrlTask({
      client,
      preferences: DEFAULT_PREFERENCES,
      url: 'chrome://extensions',
      title: 'x',
    });
    expect(outcome).toEqual({ status: 'failed', error: 'Unsupported URL.' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('saves a URL with defaults', async () => {
    const { client, fetchImpl } = clientWith([
      () => json({ response: serverLink }),
    ]);
    const outcome = await saveUrlTask({
      client,
      preferences: {
        ...DEFAULT_PREFERENCES,
        defaultCollectionId: 3,
        defaultTags: ['design'],
        duplicateDetection: false,
      },
      url: 'https://example.com',
      title: 'Example',
      description: 'Desc',
    });
    expect(outcome).toMatchObject({ status: 'saved' });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://lw.example/api/v1/links');
    expect(JSON.parse(init!.body as string)).toEqual({
      url: 'https://example.com',
      name: 'Example',
      description: 'Desc',
      collection: { id: 3 },
      tags: [{ name: 'design' }],
    });
  });

  it('skips duplicates when duplicate detection is on', async () => {
    const { client, fetchImpl } = clientWith([
      () =>
        json({
          data: { links: [serverLink], nextCursor: null },
          success: true,
          message: 'Success',
        }),
      () => json({ response: serverLink }),
    ]);
    const outcome = await saveUrlTask({
      client,
      preferences: DEFAULT_PREFERENCES,
      url: 'https://example.com/',
      title: 'Example',
    });
    expect(outcome).toMatchObject({ status: 'duplicate' });
    // Only the duplicate search ran, no POST.
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String(fetchImpl.mock.calls[0]![0])).toContain('/api/v1/search');
  });

  it('treats a 409 conflict as duplicate', async () => {
    const { client } = clientWith([
      () => json({ response: 'Link already exists' }, 409),
    ]);
    const outcome = await saveUrlTask({
      client,
      preferences: { ...DEFAULT_PREFERENCES, duplicateDetection: false },
      url: 'https://example.com/new',
      title: 'New',
    });
    expect(outcome).toMatchObject({ status: 'duplicate' });
  });

  it('saves all tabs, dedupes within the batch, and reports failures', async () => {
    const { client, fetchImpl } = clientWith([
      () => json({ response: serverLink }),
      () => json({ response: 'Server error' }, 500),
    ]);
    const outcome = await saveTabsTask({
      client,
      preferences: { ...DEFAULT_PREFERENCES, duplicateDetection: false },
      tabs: [
        { url: 'https://example.com/a', title: 'A' },
        { url: 'https://www.example.com/a/', title: 'A duplicate' },
        { url: 'https://example.com/b', title: 'B' },
        { url: 'chrome://settings', title: 'Internal' },
      ],
    });
    expect(outcome).toMatchObject({ saved: 1, duplicates: 1, failed: 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
