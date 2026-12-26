import { z } from 'zod';
import type { Tag, TagsPage } from '@/types';
import type { ApiClient } from './client';
import {
  parseWithSchema,
  responseSchema,
  tagSchema,
  tagsPageSchema,
} from './schemas';

export type TagSortOption = 0 | 1 | 2 | 3 | 4 | 5;

export interface ListTagsParams {
  sort?: TagSortOption;
  cursor?: number;
  search?: string;
}

export async function listTags(
  client: ApiClient,
  params: ListTagsParams = {},
  signal?: AbortSignal,
): Promise<TagsPage> {
  const search = new URLSearchParams();
  search.set('sort', String(params.sort ?? 2));
  if (params.cursor != null) search.set('cursor', String(params.cursor));
  if (params.search?.trim()) search.set('search', params.search.trim());
  const raw = await client.requestJson(`/api/v1/tags?${search.toString()}`, {
    signal,
  });
  return parseWithSchema(tagsPageSchema, raw, 'loading tags');
}

/** Fetches all tag pages (name A-Z), guarding against repeated cursors. */
export async function listAllTags(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<Tag[]> {
  const tags: Tag[] = [];
  const seenIds = new Set<number>();
  const seenCursors = new Set<number>();
  let cursor: number | undefined;

  for (let page = 0; page < 50; page++) {
    const result = await listTags(client, { sort: 2, cursor }, signal);
    for (const tag of result.tags) {
      if (seenIds.has(tag.id)) continue;
      seenIds.add(tag.id);
      tags.push(tag);
    }
    const next = result.nextCursor;
    if (next == null) break;
    if (seenCursors.has(next)) break;
    seenCursors.add(next);
    cursor = next;
  }
  return tags;
}

export async function createTag(client: ApiClient, name: string): Promise<Tag[]> {
  const raw = await client.requestJson('/api/v1/tags', {
    method: 'POST',
    body: { tags: [{ label: name.trim() }] },
  });
  return parseWithSchema(
    responseSchema(z.array(tagSchema)),
    raw,
    'creating the tag',
  ).response;
}

export async function renameTag(
  client: ApiClient,
  id: number,
  name: string,
): Promise<Tag> {
  const raw = await client.requestJson(`/api/v1/tags/${id}`, {
    method: 'PUT',
    body: { name: name.trim() },
  });
  return parseWithSchema(responseSchema(tagSchema), raw, 'renaming the tag')
    .response;
}

export async function deleteTag(client: ApiClient, id: number): Promise<void> {
  await client.requestJson(`/api/v1/tags/${id}`, { method: 'DELETE' });
}
