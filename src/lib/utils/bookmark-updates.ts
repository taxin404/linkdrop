import type {
  Collection,
  CollectionSummary,
  Link,
  LinksPage,
} from '@/types';
import type { UpdateLinkPayload } from '@/lib/api/links';
import { cleanTagNames, isPinned } from './links';

export interface BookmarkEditValues {
  title: string;
  url: string;
  description: string;
  collectionId: number | null;
  tags: string[];
  pinned?: boolean;
}

export type CollectionOwnerRef = Pick<CollectionSummary, 'id' | 'ownerId'>;

/**
 * Builds the full-object payload required by PUT /api/v1/links/:id.
 * pinnedBy is omitted so the update does not trigger Linkwarden's pin-only
 * early-return branch (which skips all other field edits for members).
 */
export function buildFullUpdatePayload(
  link: Link,
  values: BookmarkEditValues,
  targetCollection: CollectionOwnerRef,
): UpdateLinkPayload {
  const url = values.url.trim();
  return {
    id: link.id,
    name: values.title.trim(),
    url: url === '' ? null : url,
    description: values.description.trim(),
    icon: link.icon ?? null,
    iconWeight: link.iconWeight ?? null,
    color: link.color ?? null,
    collection: { id: targetCollection.id, ownerId: targetCollection.ownerId },
    tags: cleanTagNames(values.tags).map((name) => ({ name })),
  };
}

export function buildPinPayload(
  link: Link,
  targetCollection: CollectionOwnerRef,
  pinned: boolean,
  userId: number,
): UpdateLinkPayload {
  return {
    ...buildFullUpdatePayload(
      link,
      {
        title: link.name,
        url: link.url ?? '',
        description: link.description ?? '',
        collectionId: targetCollection.id,
        tags: link.tags.map((t) => t.name),
      },
      targetCollection,
    ),
    pinnedBy: pinned ? [{ id: userId }] : [],
  };
}

export function linkToEditorValues(link: Link, userId: number | null): BookmarkEditValues {
  return {
    title: link.name,
    url: link.url ?? '',
    description: link.description ?? '',
    collectionId: link.collection?.id ?? link.collectionId,
    tags: link.tags.map((t) => t.name),
    pinned: isPinned(link, userId),
  };
}

export interface LinksInfiniteData {
  pages: LinksPage[];
  pageParams: unknown[];
}

interface OptimisticUpdateOptions {
  pinnedOnly: boolean;
  userId: number | null;
}

/**
 * Applies an optimistic link change to one infinite-query cache entry. In the
 * favourites view, an unpinned link is removed immediately.
 */
export function applyOptimisticLinkUpdate<T extends LinksInfiniteData>(
  data: T,
  updated: Link,
  options: OptimisticUpdateOptions,
): T {
  const drop = options.pinnedOnly && !isPinned(updated, options.userId);
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      links: page.links.flatMap((item) => {
        if (item.id !== updated.id) return [item];
        return drop ? [] : [updated];
      }),
    })),
  };
}

export function removeLinksFromPages<T extends LinksInfiniteData>(
  data: T,
  ids: number[],
): T {
  const remove = new Set(ids);
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      links: page.links.filter((item) => !remove.has(item.id)),
    })),
  };
}

export function ensureCollectionRef(
  collection: Collection | CollectionSummary | undefined,
  fallbackId: number,
  fallbackOwnerId: number,
): CollectionOwnerRef {
  return {
    id: collection?.id ?? fallbackId,
    ownerId: collection?.ownerId ?? fallbackOwnerId,
  };
}
