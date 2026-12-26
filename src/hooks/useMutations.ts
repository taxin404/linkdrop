import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  bulkDeleteLinks,
  bulkUpdateLinks,
  createCollection,
  createLink,
  createTag,
  deleteCollection,
  deleteLink,
  deleteTag,
  getLink,
  renameTag,
  rePreserveLink,
  updateCollection,
  updateLink,
  uploadScreenshot,
  type CreateCollectionInput,
  type CreateLinkInput,
  type UpdateCollectionPatch,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/api/errors';
import { dataUrlToBlob } from '@/lib/browser/tabs';
import { queryKeys, type BookmarkQueryParams } from '@/lib/query/keys';
import {
  applyOptimisticLinkUpdate,
  buildFullUpdatePayload,
  buildPinPayload,
  linkToEditorValues,
  removeLinksFromPages,
  type BookmarkEditValues,
  type CollectionOwnerRef,
  type LinksInfiniteData,
} from '@/lib/utils/bookmark-updates';
import { bulkResultMessage, runBulkOperation, type BulkOutcome } from '@/lib/utils/bulk';
import { useSettings } from '@/features/settings/SettingsContext';
import type { Link } from '@/types';
import type { QuickSaveFormData } from '@/lib/validation/forms';

type TargetCollection = CollectionOwnerRef & {
  name?: string;
  color?: string;
};

type LinkCacheSnapshot = Array<[QueryKey, LinksInfiniteData | undefined]>;

function snapshotLinkCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  serverUrl: string,
): LinkCacheSnapshot {
  return queryClient.getQueriesData<LinksInfiniteData>({
    queryKey: queryKeys.linksRoot(serverUrl),
  });
}

function restoreLinkCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  snapshot: LinkCacheSnapshot | undefined,
) {
  if (!snapshot) return;
  for (const [key, data] of snapshot) {
    queryClient.setQueryData(key, data);
  }
}

function patchLinkCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  serverUrl: string,
  updater: (
    data: LinksInfiniteData,
    params: BookmarkQueryParams,
  ) => LinksInfiniteData,
) {
  const queries = queryClient
    .getQueryCache()
    .findAll({ queryKey: queryKeys.linksRoot(serverUrl) });
  for (const query of queries) {
    const data = query.state.data as LinksInfiniteData | undefined;
    if (!data?.pages) continue;
    const params = (query.queryKey[2] ?? {}) as BookmarkQueryParams;
    queryClient.setQueryData(query.queryKey, updater(data, params));
  }
}

async function invalidateAll(
  queryClient: ReturnType<typeof useQueryClient>,
  serverUrl: string,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.linksRoot(serverUrl) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.collections(serverUrl) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tags(serverUrl) }),
  ]);
}

export function useQuickSaveLink() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: async (input: {
      values: QuickSaveFormData;
      screenshotDataUrl?: string | null;
    }) => {
      if (!client) throw new Error('Not connected to Linkwarden.');
      const link = await createLink(client, {
        url: input.values.url,
        name: input.values.title,
        description: input.values.description,
        collectionId: input.values.collectionId,
        tags: input.values.tags,
      });
      let screenshotError: string | null = null;
      if (input.screenshotDataUrl) {
        try {
          await uploadScreenshot(
            client,
            link.id,
            dataUrlToBlob(input.screenshotDataUrl),
          );
        } catch (error) {
          screenshotError = getErrorMessage(error);
        }
      }
      return { link, screenshotError };
    },
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useCreateLink() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: (input: CreateLinkInput) => createLink(client!, input),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useUpdateBookmark() {
  const { client, connection, } = useSettings();
  const userId = connection?.userId ?? null;
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  return useMutation({
    mutationFn: async (input: {
      link: Link;
      values: BookmarkEditValues;
      targetCollection: TargetCollection;
    }) => {
      if (!client || !userId) throw new Error('Not connected to Linkwarden.');
      const fresh = await getLink(client, input.link.id);
      const payload = buildFullUpdatePayload(
        fresh,
        input.values,
        input.targetCollection,
      );
      let updated = await updateLink(client, payload);
      const wantPinned = Boolean(input.values.pinned);
      const wasPinned = Boolean(fresh.pinnedBy?.some((p) => p.id === userId));
      if (wantPinned !== wasPinned) {
        updated = await updateLink(
          client,
          buildPinPayload(updated, input.targetCollection, wantPinned, userId),
        );
      }
      return updated;
    },
    onMutate: async (input) => {
      const snapshot = snapshotLinkCaches(queryClient, serverUrl);
      if (!userId) return { snapshot };
      const optimistic: Link = {
        ...input.link,
        name: input.values.title.trim(),
        url: input.values.url.trim() || null,
        description: input.values.description.trim(),
        collectionId: input.targetCollection.id,
        collection: {
          ...input.link.collection,
          id: input.targetCollection.id,
          ownerId: input.targetCollection.ownerId,
          ...(input.targetCollection.name
            ? { name: input.targetCollection.name }
            : {}),
          ...(input.targetCollection.color
            ? { color: input.targetCollection.color }
            : {}),
        },
        tags: input.values.tags.map((name, index) => ({
          id: -(index + 1),
          name,
        })),
        pinnedBy:
          input.values.pinned === undefined
            ? input.link.pinnedBy
            : input.values.pinned
              ? [{ id: userId }]
              : [],
      };
      patchLinkCaches(queryClient, serverUrl, (data, params) =>
        applyOptimisticLinkUpdate(data, optimistic, {
          pinnedOnly: Boolean(params.pinnedOnly),
          userId,
        }),
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      restoreLinkCaches(queryClient, context?.snapshot);
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useTogglePin() {
  const { client, connection } = useSettings();
  const userId = connection?.userId ?? null;
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  return useMutation({
    mutationFn: async (input: { link: Link; pinned: boolean }) => {
      if (!client || !userId) throw new Error('Not connected to Linkwarden.');
      const fresh = await getLink(client, input.link.id);
      const targetRef: CollectionOwnerRef = {
        id: fresh.collection.id,
        ownerId: fresh.collection.ownerId,
      };
      return updateLink(
        client,
        buildPinPayload(fresh, targetRef, input.pinned, userId),
      );
    },
    onMutate: async (input) => {
      const snapshot = snapshotLinkCaches(queryClient, serverUrl);
      if (!userId) return { snapshot };
      const optimistic: Link = {
        ...input.link,
        pinnedBy: input.pinned ? [{ id: userId }] : [],
      };
      patchLinkCaches(queryClient, serverUrl, (data, params) =>
        applyOptimisticLinkUpdate(data, optimistic, {
          pinnedOnly: Boolean(params.pinnedOnly),
          userId,
        }),
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      restoreLinkCaches(queryClient, context?.snapshot);
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useDeleteBookmark() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  return useMutation({
    mutationFn: (id: number) => deleteLink(client!, id),
    onMutate: async (id) => {
      const snapshot = snapshotLinkCaches(queryClient, serverUrl);
      patchLinkCaches(queryClient, serverUrl, (data) =>
        removeLinksFromPages(data, [id]),
      );
      return { snapshot };
    },
    onError: (_error, _id, context) => {
      restoreLinkCaches(queryClient, context?.snapshot);
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useRePreserveBookmark() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: (id: number) => rePreserveLink(client!, id),
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useBulkDelete() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  return useMutation({
    mutationFn: (ids: number[]) => bulkDeleteLinks(client!, ids),
    onMutate: async (ids) => {
      const snapshot = snapshotLinkCaches(queryClient, serverUrl);
      patchLinkCaches(queryClient, serverUrl, (data) =>
        removeLinksFromPages(data, ids),
      );
      return { snapshot };
    },
    onError: (_error, _ids, context) => {
      restoreLinkCaches(queryClient, context?.snapshot);
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useBulkMove() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: (input: { ids: number[]; collectionId: number }) =>
      bulkUpdateLinks(client!, {
        linkIds: input.ids,
        collectionId: input.collectionId,
        tags: [],
        removePreviousTags: false,
      }),
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useBulkAddTags() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: (input: { ids: number[]; tags: string[] }) =>
      bulkUpdateLinks(client!, {
        linkIds: input.ids,
        tags: input.tags,
        removePreviousTags: false,
      }),
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useBulkRemoveTag() {
  const { client, connection } = useSettings();
  const userId = connection?.userId ?? null;
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: async (input: {
      links: Pick<Link, 'id'>[];
      tagName: string;
      onProgress?: (completed: number, total: number) => void;
    }): Promise<{ outcome: BulkOutcome; message: string }> => {
      if (!client || !userId) throw new Error('Not connected to Linkwarden.');
      const outcome = await runBulkOperation(
        input.links.map((l) => l.id),
        3,
        async (id) => {
          const fresh = await getLink(client, id);
          const targetRef: CollectionOwnerRef = {
            id: fresh.collection.id,
            ownerId: fresh.collection.ownerId,
          };
          const values = linkToEditorValues(fresh, userId);
          values.tags = values.tags.filter(
            (name) => name.toLowerCase() !== input.tagName.toLowerCase(),
          );
          await updateLink(
            client,
            buildFullUpdatePayload(fresh, values, targetRef),
          );
        },
        input.onProgress,
      );
      return {
        outcome,
        message: bulkResultMessage('Updated', outcome),
      };
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useBulkSetPinned() {
  const { client, connection } = useSettings();
  const userId = connection?.userId ?? null;
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';
  return useMutation({
    mutationFn: async (input: {
      links: Pick<Link, 'id'>[];
      pinned: boolean;
      onProgress?: (completed: number, total: number) => void;
    }): Promise<{ outcome: BulkOutcome; message: string }> => {
      if (!client || !userId) throw new Error('Not connected to Linkwarden.');
      const outcome = await runBulkOperation(
        input.links.map((l) => l.id),
        3,
        async (id) => {
          const fresh = await getLink(client, id);
          const targetRef: CollectionOwnerRef = {
            id: fresh.collection.id,
            ownerId: fresh.collection.ownerId,
          };
          await updateLink(
            client,
            buildPinPayload(fresh, targetRef, input.pinned, userId),
          );
        },
        input.onProgress,
      );
      return {
        outcome,
        message: bulkResultMessage('Updated', outcome),
      };
    },
    onSettled: () => invalidateAll(queryClient, serverUrl),
  });
}

export function useCollectionMutations() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  const create = useMutation({
    mutationFn: (input: CreateCollectionInput) => createCollection(client!, input),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  const update = useMutation({
    mutationFn: (input: { id: number; patch: UpdateCollectionPatch }) =>
      updateCollection(client!, input.id, input.patch),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteCollection(client!, id),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  return { create, update, remove };
}

export function useTagMutations() {
  const { client, connection } = useSettings();
  const queryClient = useQueryClient();
  const serverUrl = connection?.serverUrl ?? '';

  const create = useMutation({
    mutationFn: (name: string) => createTag(client!, name),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  const rename = useMutation({
    mutationFn: (input: { id: number; name: string }) =>
      renameTag(client!, input.id, input.name),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteTag(client!, id),
    onSuccess: () => invalidateAll(queryClient, serverUrl),
  });
  return { create, rename, remove };
}
