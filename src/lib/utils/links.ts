export { formatDomain } from '@/lib/validation/url';

import type {
  Collection,
  CollectionSummary,
  CollectionTreeNode,
  Link,
  LinksPage,
  Tag,
} from '@/types';

export function isPinned(link: Pick<Link, 'pinnedBy'>, userId: number | null): boolean {
  if (!userId) return false;
  return Boolean(link.pinnedBy?.some((p) => p.id === userId));
}

export function canShowThumbnail(
  link: Pick<Link, 'preview'>,
): boolean {
  return Boolean(link.preview && link.preview !== 'unavailable');
}

export function cleanTagNames(input: string | string[]): string[] {
  const raw =
    typeof input === 'string'
      ? input.split(',')
      : input;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const name = item.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result;
}

export function mergePages(
  pages: Array<Pick<LinksPage, 'links'> & { nextCursor?: number | null }>,
): Link[] {
  const seen = new Set<number>();
  const result: Link[] = [];
  for (const page of pages) {
    for (const link of page.links) {
      if (seen.has(link.id)) continue;
      seen.add(link.id);
      result.push(link);
    }
  }
  return result;
}

export function buildCollectionTree(
  collections: Array<Collection | CollectionSummary>,
): CollectionTreeNode[] {
  const byId = new Map<number, Collection>();
  for (const c of collections) {
    // Every entry from the API is a full Collection; normalize missing arrays.
    byId.set(c.id, {
      ...(c as Collection),
      members: (c as Collection).members ?? [],
      parent: (c as Collection).parent ?? null,
      description: (c as Collection).description ?? '',
      color: (c as Collection).color ?? '#6366f1',
      isPublic: (c as Collection).isPublic ?? false,
      parentId: (c as Collection).parentId ?? null,
    });
  }

  const children = new Map<number, Collection[]>();
  for (const c of byId.values()) {
    if (c.parentId != null && byId.has(c.parentId) && c.parentId !== c.id) {
      const bucket = children.get(c.parentId) ?? [];
      bucket.push(c);
      children.set(c.parentId, bucket);
    }
  }

  const visited = new Set<number>();
  const build = (c: Collection, depth: number): CollectionTreeNode => {
    visited.add(c.id);
    const nodeChildren: CollectionTreeNode[] = [];
    for (const child of children.get(c.id) ?? []) {
      if (visited.has(child.id)) continue;
      nodeChildren.push(build(child, depth + 1));
    }
    return { collection: c, depth, children: nodeChildren };
  };

  const roots = [...byId.values()].filter(
    (c) =>
      c.parentId == null ||
      !byId.has(c.parentId) ||
      c.parentId === c.id,
  );

  const tree: CollectionTreeNode[] = [];
  for (const root of roots) {
    if (visited.has(root.id)) continue;
    tree.push(build(root, 0));
  }
  // Remaining nodes are part of a parent cycle; surface each unvisited one as
  // a root and let visited-guarding break the loop.
  for (const c of byId.values()) {
    if (visited.has(c.id)) continue;
    tree.push(build(c, 0));
  }
  return tree;
}

export function flattenCollectionTree(
  tree: CollectionTreeNode[],
): CollectionTreeNode[] {
  const out: CollectionTreeNode[] = [];
  const walk = (nodes: CollectionTreeNode[]) => {
    for (const node of nodes) {
      out.push(node);
      walk(node.children);
    }
  };
  walk(tree);
  return out;
}

export function collectionPath(
  collections: Array<Collection | CollectionSummary>,
  id: number | null,
): string {
  if (id == null) return '';
  const byId = new Map(collections.map((c) => [c.id, c]));
  const current = byId.get(id);
  if (!current) return '';
  const names: string[] = [current.name];
  const visited = new Set<number>([current.id]);
  let parentId = current.parentId ?? null;
  while (parentId != null && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    names.unshift(parent.name);
    parentId = parent.parentId ?? null;
  }
  return names.join(' / ');
}

export function collectionNameFor(
  link: Pick<Link, 'collection'>,
  collections: Array<Collection | CollectionSummary>,
): string {
  return (
    collections.find((c) => c.id === link.collection?.id)?.name ??
    link.collection?.name ??
    'Uncategorized'
  );
}

export function tagNames(tags: Pick<Tag, 'name'>[]): string[] {
  return tags.map((t) => t.name);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function relativeDate(date: string | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.round((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(date);
}
