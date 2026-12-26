import { describe, expect, it } from 'vitest';
import type { Collection, Link } from '@/types';
import {
  applyOptimisticLinkUpdate,
  buildFullUpdatePayload,
  buildPinPayload,
  linkToEditorValues,
  removeLinksFromPages,
} from '@/lib/utils/bookmark-updates';
import {
  bulkResultMessage,
  runBulkOperation,
} from '@/lib/utils/bulk';

const collection = (id = 3, ownerId = 1): Collection => ({
  id,
  name: 'Inbox',
  ownerId,
  description: '',
  color: '#6366f1',
  icon: null,
  iconWeight: null,
  parentId: null,
  parent: null,
  isPublic: false,
  members: [],
  _count: { links: 0 },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const link: Link = {
  id: 10,
  name: 'Old title',
  url: 'https://example.com/old',
  description: 'Old description',
  type: 'url',
  icon: 'globe',
  iconWeight: '2',
  color: '#000000',
  collectionId: 3,
  collection: {
    id: 3,
    name: 'Inbox',
    ownerId: 1,
    description: '',
    color: '#6366f1',
    icon: null,
    iconWeight: null,
    parentId: null,
    isPublic: false,
  },
  tags: [
    { id: 1, name: 'old' },
    { id: 2, name: 'keep' },
  ],
  pinnedBy: [{ id: 1 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

describe('bookmark update payloads', () => {
  it('builds a complete full-object PUT payload without pinnedBy', () => {
    const payload = buildFullUpdatePayload(
      link,
      {
        title: '  New title ',
        url: ' https://example.com/new ',
        description: ' Fresh ',
        collectionId: 4,
        tags: ['one', 'One', ' two '],
      },
      collection(4, 1),
    );
    expect(payload).toEqual({
      id: 10,
      name: 'New title',
      url: 'https://example.com/new',
      description: 'Fresh',
      icon: 'globe',
      iconWeight: '2',
      color: '#000000',
      collection: { id: 4, ownerId: 1 },
      tags: [{ name: 'one' }, { name: 'two' }],
    });
    expect('pinnedBy' in payload).toBe(false);
  });

  it('allows empty url for file-only links', () => {
    const fileLink = { ...link, url: null };
    const payload = buildFullUpdatePayload(
      fileLink,
      { title: 'File', url: '', description: '', collectionId: 3, tags: [] },
      collection(3),
    );
    expect(payload.url).toBeNull();
    expect(payload.tags).toEqual([]);
  });

  it('builds pin payloads with pinnedBy id or empty array', () => {
    const pinned = buildPinPayload(link, collection(3, 1), true, 1);
    expect(pinned.pinnedBy).toEqual([{ id: 1 }]);
    const unpinned = buildPinPayload(link, collection(3, 1), false, 1);
    expect(unpinned.pinnedBy).toEqual([]);
    expect(pinned.collection).toEqual({ id: 3, ownerId: 1 });
    expect(pinned.name).toBe('Old title');
  });

  it('maps a link into editor values', () => {
    expect(linkToEditorValues(link, 1)).toEqual({
      title: 'Old title',
      url: 'https://example.com/old',
      description: 'Old description',
      collectionId: 3,
      tags: ['old', 'keep'],
      pinned: true,
    });
    expect(linkToEditorValues(link, 2).pinned).toBe(false);
  });
});

describe('optimistic cache helpers', () => {
  const page = (links: Link[], nextCursor: number | null = null) => ({
    links,
    nextCursor,
  });
  const data = () => ({
    pages: [page([link, { ...link, id: 11, pinnedBy: [] }])],
    pageParams: [undefined],
  });

  it('updates a link across pages while keeping order', () => {
    const updated = applyOptimisticLinkUpdate(
      data(),
      { ...link, name: 'Edited' },
      { pinnedOnly: false, userId: 1 },
    );
    expect(updated.pages[0]!.links.map((l) => l.name)).toEqual(['Edited', 'Old title']);
  });

  it('removes an unpinned link from the favourites view', () => {
    const updated = applyOptimisticLinkUpdate(
      data(),
      { ...link, pinnedBy: [] },
      { pinnedOnly: true, userId: 1 },
    );
    expect(updated.pages[0]!.links.map((l) => l.id)).toEqual([11]);
  });

  it('keeps a pinned link in the favourites view', () => {
    const updated = applyOptimisticLinkUpdate(
      data(),
      { ...link, name: 'Pinned edit' },
      { pinnedOnly: true, userId: 1 },
    );
    expect(updated.pages[0]!.links.map((l) => l.id)).toEqual([10, 11]);
    expect(updated.pages[0]!.links[0]!.name).toBe('Pinned edit');
  });

  it('removes multiple links', () => {
    const updated = removeLinksFromPages(data(), [10, 11]);
    expect(updated.pages[0]!.links).toEqual([]);
  });
});

describe('bulk operation helpers', () => {
  it('runs operations with bounded concurrency and records partial failures', async () => {
    let active = 0;
    let maxActive = 0;
    const outcome = await runBulkOperation([1, 2, 3, 4, 5], 2, async (id) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      if (id === 2 || id === 4) throw new Error(`failed ${id}`);
    });
    expect(maxActive).toBeLessThanOrEqual(2);
    expect(outcome.succeeded.sort()).toEqual([1, 3, 5]);
    expect(outcome.failed.map((f) => f.id).sort()).toEqual([2, 4]);
    expect(outcome.failed[0]!.error).toMatch(/failed/);
  });

  it('never claims full success on partial failure', () => {
    expect(
      bulkResultMessage('Updated', {
        succeeded: [1, 2],
        failed: [{ id: 3, error: 'no' }],
      }),
    ).toBe('Updated 2 of 3 bookmarks. 1 failed.');
    expect(
      bulkResultMessage('Deleted', { succeeded: [1], failed: [] }),
    ).toBe('Deleted 1 bookmark.');
    expect(
      bulkResultMessage('Updated', {
        succeeded: [],
        failed: [
          { id: 1, error: 'a' },
          { id: 2, error: 'b' },
        ],
      }),
    ).toBe('Could not update 2 bookmarks.');
  });

  it('treats an empty list as a no-op', async () => {
    const outcome = await runBulkOperation([], 3, async () => {});
    expect(outcome).toEqual({ succeeded: [], failed: [] });
  });
});
