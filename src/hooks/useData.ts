import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { listCollections } from '@/lib/api/collections';
import { searchLinks, type SearchLinksParams } from '@/lib/api/links';
import { listAllTags } from '@/lib/api/tags';
import { queryKeys } from '@/lib/query/keys';
import { useSettings } from '@/features/settings/SettingsContext';

export function useCollections() {
  const { client, connection } = useSettings();
  const serverUrl = connection?.serverUrl ?? '';
  return useQuery({
    queryKey: queryKeys.collections(serverUrl),
    queryFn: () => listCollections(client!),
    enabled: Boolean(client),
  });
}

export function useTags() {
  const { client, connection } = useSettings();
  const serverUrl = connection?.serverUrl ?? '';
  return useQuery({
    queryKey: queryKeys.tags(serverUrl),
    queryFn: ({ signal }) => listAllTags(client!, signal),
    enabled: Boolean(client),
  });
}

export function useBookmarks(
  params: SearchLinksParams,
  options: { enabled?: boolean } = {},
) {
  const { client, connection } = useSettings();
  const serverUrl = connection?.serverUrl ?? '';
  return useInfiniteQuery({
    queryKey: queryKeys.links(serverUrl, params),
    queryFn: ({ pageParam, signal }) =>
      searchLinks(client!, { ...params, cursor: pageParam }, signal),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(client) && (options.enabled ?? true),
  });
}
