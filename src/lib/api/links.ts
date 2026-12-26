import { z } from 'zod';
import type { Link, LinksPage, SortOption } from '@/types';
import { cleanTagNames } from '@/lib/utils/links';
import { normalizeUrlForComparison } from '@/lib/validation/url';
import type { ApiClient } from './client';
import {
  linkSchema,
  linksPageSchema,
  parseWithSchema,
  responseSchema,
} from './schemas';

export interface SearchLinksParams {
  sort?: SortOption;
  cursor?: number;
  collectionId?: number | null;
  tagId?: number | null;
  pinnedOnly?: boolean;
  searchQueryString?: string;
}

export function buildSearchQuery(params: SearchLinksParams): string {
  const search = new URLSearchParams();
  if (params.sort !== undefined) search.set('sort', String(params.sort));
  if (params.cursor !== undefined && params.cursor !== null) {
    search.set('cursor', String(params.cursor));
  }
  if (params.collectionId != null) {
    search.set('collectionId', String(params.collectionId));
  }
  if (params.tagId != null) {
    search.set('tagId', String(params.tagId));
  }
  if (params.pinnedOnly) search.set('pinnedOnly', 'true');
  const query = params.searchQueryString?.trim();
  if (query) search.set('searchQueryString', query);
  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

export async function searchLinks(
  client: ApiClient,
  params: SearchLinksParams,
  signal?: AbortSignal,
): Promise<LinksPage> {
  const raw = await client.requestJson(
    `/api/v1/search${buildSearchQuery(params)}`,
    { signal },
  );
  return parseWithSchema(linksPageSchema, raw, 'searching bookmarks');
}

export interface CreateLinkInput {
  url: string;
  name?: string;
  description?: string;
  collectionId?: number | null;
  tags?: string[];
}

export async function createLink(
  client: ApiClient,
  input: CreateLinkInput,
): Promise<Link> {
  const body: Record<string, unknown> = {
    url: input.url.trim(),
    tags: cleanTagNames(input.tags ?? []).map((name) => ({ name })),
  };
  if (input.name?.trim()) body.name = input.name.trim();
  if (input.description?.trim()) body.description = input.description.trim();
  if (input.collectionId != null) body.collection = { id: input.collectionId };
  const raw = await client.requestJson('/api/v1/links', {
    method: 'POST',
    body,
  });
  return parseWithSchema(responseSchema(linkSchema), raw, 'saving the bookmark')
    .response;
}

export async function getLink(client: ApiClient, id: number): Promise<Link> {
  const raw = await client.requestJson(`/api/v1/links/${id}`);
  return parseWithSchema(responseSchema(linkSchema), raw, 'loading the bookmark')
    .response;
}

export interface UpdateLinkPayload {
  id: number;
  name: string | null;
  url: string | null;
  description: string | null;
  collection: { id: number; ownerId: number };
  tags: { id?: number; name: string }[];
  icon?: string | null;
  iconWeight?: string | null;
  color?: string | null;
  pinnedBy?: { id?: number }[];
}

/**
 * Linkwarden's PUT /api/v1/links/:id is a full-object replace. Callers must
 * send the complete link, not a partial patch.
 */
export async function updateLink(
  client: ApiClient,
  payload: UpdateLinkPayload,
): Promise<Link> {
  const raw = await client.requestJson(`/api/v1/links/${payload.id}`, {
    method: 'PUT',
    body: payload,
  });
  return parseWithSchema(
    responseSchema(linkSchema),
    raw,
    'updating the bookmark',
  ).response;
}

export async function deleteLink(client: ApiClient, id: number): Promise<void> {
  await client.requestJson(`/api/v1/links/${id}`, { method: 'DELETE' });
}

export async function bulkDeleteLinks(
  client: ApiClient,
  linkIds: number[],
): Promise<void> {
  await client.requestJson('/api/v1/links', {
    method: 'DELETE',
    body: { linkIds },
  });
}

export interface BulkUpdateInput {
  linkIds: number[];
  tags?: string[];
  collectionId?: number | null;
  removePreviousTags?: boolean;
}

/**
 * Bulk PUT can move links and set/replace tags, but Linkwarden returns a single
 * 400 if any item failed, with no per-id detail. Callers handle partial failure
 * messaging carefully.
 */
export async function bulkUpdateLinks(
  client: ApiClient,
  input: BulkUpdateInput,
): Promise<void> {
  const newData: Record<string, unknown> = {
    tags: cleanTagNames(input.tags ?? []).map((name) => ({ name })),
  };
  if (input.collectionId != null) newData.collectionId = input.collectionId;
  await client.requestJson('/api/v1/links', {
    method: 'PUT',
    body: {
      links: input.linkIds.map((id) => ({ id })),
      removePreviousTags: Boolean(input.removePreviousTags),
      newData,
    },
  });
}

export async function uploadScreenshot(
  client: ApiClient,
  linkId: number,
  blob: Blob,
): Promise<Link> {
  const form = new FormData();
  form.append('file', blob, 'screenshot.png');
  const raw = await client.requestJson(
    `/api/v1/archives/${linkId}?format=0`,
    { method: 'POST', body: form },
  );
  return parseWithSchema(
    responseSchema(linkSchema),
    raw,
    'uploading the screenshot',
  ).response;
}

export async function fetchPreviewBlob(
  client: ApiClient,
  linkId: number,
  updatedAt: string | undefined,
  signal?: AbortSignal,
): Promise<Blob> {
  const suffix = updatedAt ? `&updatedAt=${encodeURIComponent(updatedAt)}` : '';
  return client.requestBlob(
    `/api/v1/archives/${linkId}?format=1&preview=true${suffix}`,
    { signal },
  );
}

export async function findDuplicateLink(
  client: ApiClient,
  url: string,
  signal?: AbortSignal,
): Promise<Link | null> {
  const target = normalizeUrlForComparison(url);
  if (!target) return null;
  const page = await searchLinks(
    client,
    { sort: 0, searchQueryString: url.trim() },
    signal,
  );
  return (
    page.links.find(
      (link) =>
        link.url != null &&
        normalizeUrlForComparison(link.url) === target,
    ) ?? null
  );
}

/**
 * Linkwarden "archives" are preservation snapshots. This resets them so the
 * server worker re-preserves the page; it is not an archive/unarchive toggle.
 */
export async function rePreserveLink(client: ApiClient, id: number): Promise<void> {
  await client.requestJson(`/api/v1/links/${id}/archive`, { method: 'PUT' });
}

export const linkArraySchema = z.array(linkSchema);
