import { describe, expect, it } from 'vitest';
import type { Collection, Link, Tag } from '@/types';
import {
  buildCollectionTree,
  canShowThumbnail,
  cleanTagNames,
  flattenCollectionTree,
  isPinned,
  mergePages,
  collectionPath,
} from '@/lib/utils/links';

const tag = (id: number, name: string): Tag => ({
  id,
  name,
  ownerId: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const link = (id: number, overrides: Partial<Link> = {}): Link => ({
  id,
  name: `Link ${id}`,
  url: `https://example.com/${id}`,
  description: '',
  type: 'url',
  collectionId: 1,
  collection: {
    id: 1,
    name: 'Inbox',
    ownerId: 1,
    description: '',
    color: '#6366f1',
    icon: null,
    iconWeight: null,
    parentId: null,
    isPublic: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  tags: [tag(1, 'design')],
  pinnedBy: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const collection = (
  id: number,
  name: string,
  parentId: number | null = null,
): Collection => ({
  id,
  name,
  description: '',
  color: '#6366f1',
  icon: null,
  iconWeight: null,
  parentId,
  parent: null,
  isPublic: false,
  ownerId: 1,
  members: [],
  _count: { links: 0 },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('collection tree', () => {
  it('nests collections and flattens them in display order', () => {
    const tree = buildCollectionTree([
      collection(1, 'Work'),
      collection(2, 'Design', 1),
      collection(3, 'Inspiration'),
      collection(4, 'UI', 2),
    ]);
    expect(tree.map((n) => n.collection.id)).toEqual([1, 3]);
    expect(tree[0]!.children.map((n) => n.collection.id)).toEqual([2]);
    expect(tree[0]!.children[0]!.children.map((n) => n.collection.id)).toEqual([
      4,
    ]);
    expect(flattenCollectionTree(tree).map((n) => [n.collection.id, n.depth])).toEqual([
      [1, 0],
      [2, 1],
      [4, 2],
      [3, 0],
    ]);
  });

  it('treats collections with missing parents as roots', () => {
    const tree = buildCollectionTree([collection(5, 'Orphan', 99)]);
    expect(tree.map((n) => n.collection.id)).toEqual([5]);
  });

  it('handles parent cycles without infinite recursion', () => {
    const tree = buildCollectionTree([
      collection(1, 'A', 2),
      collection(2, 'B', 1),
    ]);
    expect(flattenCollectionTree(tree)).toHaveLength(2);
  });

  it('builds a readable path', () => {
    const cols = [
      collection(1, 'Work'),
      collection(2, 'Design', 1),
      collection(3, 'UI', 2),
    ];
    expect(collectionPath(cols, 3)).toBe('Work / Design / UI');
    expect(collectionPath(cols, 999)).toBe('');
  });
});

describe('bookmark helpers', () => {
  it('detects pin state for the current user', () => {
    expect(isPinned(link(1, { pinnedBy: [{ id: 7 }] }), 7)).toBe(true);
    expect(isPinned(link(1, { pinnedBy: [{ id: 8 }] }), 7)).toBe(false);
    expect(isPinned(link(1, { pinnedBy: undefined }), 7)).toBe(false);
  });

  it('shows thumbnails only when a preview is available', () => {
    expect(canShowThumbnail(link(1, { preview: 'archives/preview/1/1.jpeg' }))).toBe(true);
    expect(canShowThumbnail(link(1, { preview: 'unavailable' }))).toBe(false);
    expect(canShowThumbnail(link(1, { preview: null }))).toBe(false);
    expect(canShowThumbnail(link(1, { preview: undefined }))).toBe(false);
  });

  it('cleans, trims and dedupes tag names case-insensitively', () => {
    expect(cleanTagNames([' Design ', 'design', '', '  UI', 'ui '])).toEqual([
      'Design',
      'UI',
    ]);
    expect(cleanTagNames('react, typescript,  React ')).toEqual([
      'react',
      'typescript',
    ]);
  });

  it('merges paginated results without duplicate ids', () => {
    const merged = mergePages([
      { links: [link(2), link(1)], nextCursor: 1 },
      { links: [link(1), link(3)], nextCursor: null },
    ]);
    expect(merged.map((l) => l.id)).toEqual([2, 1, 3]);
  });
});
