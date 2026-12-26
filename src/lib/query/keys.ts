import type { SearchLinksParams } from '@/lib/api/links';

export const queryKeys = {
  collections: (serverUrl: string) => ['collections', serverUrl] as const,
  tags: (serverUrl: string) => ['tags', serverUrl] as const,
  linksRoot: (serverUrl: string) => ['links', serverUrl] as const,
  links: (serverUrl: string, params: SearchLinksParams) =>
    ['links', serverUrl, params] as const,
  thumbnail: (serverUrl: string, linkId: number, updatedAt?: string) =>
    ['thumbnail', serverUrl, linkId, updatedAt ?? ''] as const,
  link: (serverUrl: string, id: number) => ['link', serverUrl, id] as const,
};

export interface BookmarkQueryParams extends Omit<SearchLinksParams, 'cursor'> {
  searchQuery?: string;
}
