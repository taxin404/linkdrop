import { z } from 'zod';
import type { Collection } from '@/types';
import { ApiError } from './errors';
import type { ApiClient } from './client';
import {
  collectionSchema,
  parseWithSchema,
  responseSchema,
} from './schemas';

export async function listCollections(client: ApiClient): Promise<Collection[]> {
  const raw = await client.requestJson('/api/v1/collections');
  return parseWithSchema(
    responseSchema(z.array(collectionSchema)),
    raw,
    'loading collections',
  ).response;
}

export async function getCollection(
  client: ApiClient,
  id: number,
): Promise<Collection | null> {
  const raw = await client.requestJson(`/api/v1/collections/${id}`);
  return parseWithSchema(
    responseSchema(collectionSchema.nullable()),
    raw,
    'loading the collection',
  ).response;
}

export interface CreateCollectionInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string | null;
  iconWeight?: string | null;
  parentId?: number | null;
}

export async function createCollection(
  client: ApiClient,
  input: CreateCollectionInput,
): Promise<Collection> {
  const body: Record<string, unknown> = { name: input.name.trim() };
  if (input.description?.trim()) body.description = input.description.trim();
  if (input.color) body.color = input.color;
  if (input.icon) body.icon = input.icon;
  if (input.iconWeight) body.iconWeight = input.iconWeight;
  if (input.parentId != null) body.parentId = input.parentId;
  const raw = await client.requestJson('/api/v1/collections', {
    method: 'POST',
    body,
  });
  return parseWithSchema(
    responseSchema(collectionSchema),
    raw,
    'creating the collection',
  ).response;
}

export interface UpdateCollectionPatch {
  name?: string;
  description?: string;
  color?: string;
  icon?: string | null;
  iconWeight?: string | null;
  parentId?: number | 'root' | null;
  isPublic?: boolean;
}

/**
 * Fetches the collection first so the required `members` array is resent
 * exactly as it is. PUT is a full replace and sending `members: []` would wipe
 * collection sharing on the server.
 */
export async function updateCollection(
  client: ApiClient,
  id: number,
  patch: UpdateCollectionPatch,
): Promise<Collection> {
  const current = await getCollection(client, id);
  if (!current) {
    throw new ApiError('That collection no longer exists.', {
      kind: 'not_found',
      status: 404,
    });
  }

  const body: Record<string, unknown> = {
    id,
    name: (patch.name ?? current.name).trim(),
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : current.description ?? '',
    color: patch.color ?? current.color ?? '#6366f1',
    icon: patch.icon !== undefined ? patch.icon : current.icon ?? null,
    iconWeight:
      patch.iconWeight !== undefined
        ? patch.iconWeight
        : current.iconWeight ?? null,
    parentId:
      patch.parentId !== undefined
        ? patch.parentId
        : current.parentId ?? 'root',
    members: current.members.map((m) => ({
      userId: m.userId,
      canCreate: m.canCreate,
      canUpdate: m.canUpdate,
      canDelete: m.canDelete,
    })),
  };
  if (patch.isPublic !== undefined) body.isPublic = patch.isPublic;

  const raw = await client.requestJson(`/api/v1/collections/${id}`, {
    method: 'PUT',
    body,
  });
  return parseWithSchema(
    responseSchema(collectionSchema),
    raw,
    'updating the collection',
  ).response;
}

export async function deleteCollection(
  client: ApiClient,
  id: number,
): Promise<void> {
  await client.requestJson(`/api/v1/collections/${id}`, { method: 'DELETE' });
}
