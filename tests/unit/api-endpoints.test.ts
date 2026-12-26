import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/lib/api/client';
import {
  bulkDeleteLinks,
  bulkUpdateLinks,
  createLink,
  deleteLink,
  findDuplicateLink,
  getLink,
  searchLinks,
  updateLink,
  uploadScreenshot,
} from '@/lib/api/links';
import {
  createCollection,
  deleteCollection,
  listCollections,
  updateCollection,
} from '@/lib/api/collections';
import {
  createTag,
  deleteTag,
  listAllTags,
  renameTag,
} from '@/lib/api/tags';
import {
  fetchConfig,
  fetchCurrentUser,
  loginWithPassword,
  revokeSession,
  testConnection,
} from '@/lib/api/auth';

const serverLink = {
  id: 10,
  name: 'Example',
  url: 'https://example.com',
  description: 'A site',
  type: 'url',
  collectionId: 3,
  collection: {
    id: 3,
    name: 'Inbox',
    ownerId: 1,
    color: '#0ea5e9',
    description: '',
    isPublic: false,
  },
  tags: [{ id: 4, name: 'design' }],
  pinnedBy: [{ id: 1 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const serverCollection = {
  id: 3,
  name: 'Inbox',
  description: 'Default',
  color: '#0ea5e9',
  icon: null,
  iconWeight: null,
  parentId: null,
  parent: null,
  isPublic: false,
  ownerId: 1,
  members: [
    {
      userId: 2,
      canCreate: true,
      canUpdate: false,
      canDelete: false,
      user: { id: 2, username: 'alex', name: 'Alex' },
    },
  ],
  _count: { links: 2 },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const serverTag = {
  id: 4,
  name: 'design',
  ownerId: 1,
  _count: { links: 2 },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

function mockFetch(...responses: Response[]) {
  const fn = vi.fn();
  for (const response of responses) fn.mockResolvedValueOnce(response);
  vi.stubGlobal('fetch', fn);
  return fn;
}

const client = new ApiClient({ baseUrl: 'https://lw.example', token: 'tok' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('links API', () => {
  it('uses /api/v1/search with query params and parses pages', async () => {
    const fetchMock = mockFetch(
      jsonResponse({
        data: { links: [serverLink], nextCursor: 25 },
        success: true,
        message: 'Success',
      }),
    );
    const page = await searchLinks(client, {
      sort: 2,
      cursor: 10,
      collectionId: 3,
      tagId: 4,
      pinnedOnly: true,
      searchQueryString: 'design systems',
    });
    expect(page.links).toHaveLength(1);
    expect(page.nextCursor).toBe(25);
    const url = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(url.pathname).toBe('/api/v1/search');
    expect(url.searchParams.get('sort')).toBe('2');
    expect(url.searchParams.get('cursor')).toBe('10');
    expect(url.searchParams.get('collectionId')).toBe('3');
    expect(url.searchParams.get('tagId')).toBe('4');
    expect(url.searchParams.get('pinnedOnly')).toBe('true');
    expect(url.searchParams.get('searchQueryString')).toBe('design systems');
  });

  it('handles the Meilisearch empty-result shape where data is an array', async () => {
    mockFetch(
      jsonResponse({ data: [], success: true, message: 'Nothing found.' }),
    );
    const page = await searchLinks(client, { sort: 0, searchQueryString: 'zzzz' });
    expect(page).toEqual({ links: [], nextCursor: null });
  });

  it('omits empty search params', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ data: { links: [], nextCursor: null }, success: true, message: 'Success' }),
    );
    await searchLinks(client, { sort: 0, searchQueryString: '   ' });
    const url = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(url.searchParams.get('sort')).toBe('0');
    expect(url.searchParams.has('cursor')).toBe(false);
    expect(url.searchParams.has('collectionId')).toBe(false);
    expect(url.searchParams.has('pinnedOnly')).toBe(false);
    expect(url.searchParams.has('searchQueryString')).toBe(false);
  });

  it('creates links with the verified payload', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: serverLink }));
    const link = await createLink(client, {
      url: 'https://example.com',
      name: 'Example',
      description: 'A site',
      collectionId: 3,
      tags: ['design', 'react'],
    });
    expect(link.id).toBe(10);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/links');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      url: 'https://example.com',
      name: 'Example',
      description: 'A site',
      collection: { id: 3 },
      tags: [{ name: 'design' }, { name: 'react' }],
    });
  });

  it('creates links without collection when none is selected', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: serverLink }));
    await createLink(client, { url: 'https://example.com' });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body.collection).toBeUndefined();
    expect(body.tags).toEqual([]);
  });

  it('gets a single link', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: serverLink }));
    const link = await getLink(client, 10);
    expect(link.id).toBe(10);
    expect(fetchMock.mock.calls[0]![0]).toBe('https://lw.example/api/v1/links/10');
  });

  it('updates links with a complete full-object payload', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: { ...serverLink, name: 'New' } }));
    await updateLink(client, {
      id: 10,
      name: 'New',
      url: 'https://example.com',
      description: 'Updated',
      icon: null,
      iconWeight: null,
      color: null,
      collection: { id: 3, ownerId: 1 },
      tags: [{ name: 'design' }],
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/links/10');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toMatchObject({
      id: 10,
      name: 'New',
      collection: { id: 3, ownerId: 1 },
      tags: [{ name: 'design' }],
    });
  });

  it('deletes one link and bulk deletes with linkIds', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ response: serverLink }),
      jsonResponse({ response: { count: 2 } }),
    );
    await deleteLink(client, 10);
    await bulkDeleteLinks(client, [10, 11]);
    const [u1, i1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(u1).toBe('https://lw.example/api/v1/links/10');
    expect(i1.method).toBe('DELETE');
    const [u2, i2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(u2).toBe('https://lw.example/api/v1/links');
    expect(i2.method).toBe('DELETE');
    expect(JSON.parse(i2.body as string)).toEqual({ linkIds: [10, 11] });
  });

  it('sends bulk update payload to PUT /api/v1/links', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: 'All links updated successfully' }));
    await bulkUpdateLinks(client, {
      linkIds: [10, 11],
      tags: ['shared'],
      collectionId: 5,
      removePreviousTags: false,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/links');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({
      links: [{ id: 10 }, { id: 11 }],
      removePreviousTags: false,
      newData: { tags: [{ name: 'shared' }], collectionId: 5 },
    });
  });

  it('uploads a screenshot as multipart to format=0', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: { ...serverLink, image: 'archives/3/10.png' } }));
    const blob = new Blob(['png'], { type: 'image/png' });
    await uploadScreenshot(client, 10, blob);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/archives/10?format=0');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    const file = (init.body as FormData).get('file') as File;
    expect(file.name).toBe('screenshot.png');
    expect(file.type).toBe('image/png');
  });

  it('finds duplicate links by normalized URL', async () => {
    const other = {
      ...serverLink,
      id: 20,
      url: 'https://other.example/',
    };
    const same = {
      ...serverLink,
      id: 21,
      url: 'http://www.example.com/home/#section',
    };
    const fetchMock = mockFetch(
      jsonResponse({ data: { links: [other, same], nextCursor: null }, success: true, message: 'Success' }),
    );
    const duplicate = await findDuplicateLink(client, 'https://example.com/home/');
    expect(duplicate?.id).toBe(21);
    const url = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(url.searchParams.get('searchQueryString')).toBe('https://example.com/home/');
  });
});

describe('collections API', () => {
  it('lists collections and validates response', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: [serverCollection] }));
    const collections = await listCollections(client);
    expect(collections[0]!.name).toBe('Inbox');
    expect(collections[0]!.members).toHaveLength(1);
    expect(fetchMock.mock.calls[0]![0]).toBe('https://lw.example/api/v1/collections');
  });

  it('creates a collection with nested parent and metadata', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: serverCollection }));
    await createCollection(client, {
      name: 'Inbox',
      description: 'Default',
      color: '#0ea5e9',
      icon: 'folder',
      parentId: 9,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/collections');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Inbox',
      description: 'Default',
      color: '#0ea5e9',
      icon: 'folder',
      parentId: 9,
    });
  });

  it('updates a collection by fetching fresh members first (never wipes sharing)', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ response: serverCollection }),
      jsonResponse({ response: { ...serverCollection, name: 'Renamed' } }),
    );
    const updated = await updateCollection(client, 3, {
      name: 'Renamed',
      description: 'Default',
      color: '#0ea5e9',
      icon: null,
      iconWeight: null,
      parentId: 'root',
    });
    expect(updated.name).toBe('Renamed');
    const [u1, i1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(u1).toBe('https://lw.example/api/v1/collections/3');
    expect(i1.method).toBe('GET');
    const [u2, i2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(u2).toBe('https://lw.example/api/v1/collections/3');
    expect(i2.method).toBe('PUT');
    expect(JSON.parse(i2.body as string)).toEqual({
      id: 3,
      name: 'Renamed',
      description: 'Default',
      color: '#0ea5e9',
      icon: null,
      iconWeight: null,
      parentId: 'root',
      members: [
        { userId: 2, canCreate: true, canUpdate: false, canDelete: false },
      ],
    });
  });

  it('deletes collections', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: serverCollection }));
    await deleteCollection(client, 3);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/collections/3');
    expect(init.method).toBe('DELETE');
  });
});

describe('tags API', () => {
  it('lists tags pages and follows nextCursor', async () => {
    const t2 = { ...serverTag, id: 5, name: 'react' };
    const fetchMock = mockFetch(
      jsonResponse({
        data: { tags: [serverTag], nextCursor: 4 },
        success: true,
        message: 'Success',
      }),
      jsonResponse({
        data: { tags: [t2], nextCursor: null },
        success: true,
        message: 'Success',
      }),
    );
    const tags = await listAllTags(client);
    expect(tags.map((t) => t.name)).toEqual(['design', 'react']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const url2 = new URL(fetchMock.mock.calls[1]![0] as string);
    expect(url2.searchParams.get('cursor')).toBe('4');
  });

  it('stops tag pagination if the server repeats a cursor', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ data: { tags: [serverTag], nextCursor: 4 }, success: true, message: 'Success' }),
      jsonResponse({ data: { tags: [serverTag], nextCursor: 4 }, success: true, message: 'Success' }),
    );
    const tags = await listAllTags(client);
    expect(tags).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('creates, renames and deletes tags', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ response: [serverTag] }),
      jsonResponse({ response: { ...serverTag, name: 'ui' } }),
      jsonResponse({ response: serverTag }),
    );
    await createTag(client, 'design');
    await renameTag(client, 4, 'ui');
    await deleteTag(client, 4);
    const [u1, i1] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(u1).toBe('https://lw.example/api/v1/tags');
    expect(i1.method).toBe('POST');
    expect(JSON.parse(i1.body as string)).toEqual({ tags: [{ label: 'design' }] });
    const [u2, i2] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(u2).toBe('https://lw.example/api/v1/tags/4');
    expect(i2.method).toBe('PUT');
    expect(JSON.parse(i2.body as string)).toEqual({ name: 'ui' });
    const [u3, i3] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(u3).toBe('https://lw.example/api/v1/tags/4');
    expect(i3.method).toBe('DELETE');
  });
});

describe('auth API', () => {
  it('logs in with password against /api/v1/session and returns only the token', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: { token: 'session_tok' } }));
    const token = await loginWithPassword('https://lw.example', {
      username: 'alice',
      password: 'password123',
      sessionName: 'Linkdrop',
    });
    expect(token).toBe('session_tok');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/session');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      username: 'alice',
      password: 'password123',
      sessionName: 'Linkdrop',
    });
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('fetches current user and server config', async () => {
    const user = { id: 1, username: 'alice', name: 'Alice' };
    const config = { INSTANCE_VERSION: 'v2.18.0', DEMO: null };
    mockFetch(
      jsonResponse({ response: user }),
      jsonResponse({ response: config }),
    );
    const me = await fetchCurrentUser(client);
    const cfg = await fetchConfig(client);
    expect(me.username).toBe('alice');
    expect(cfg.INSTANCE_VERSION).toBe('v2.18.0');
  });

  it('tests connection with config + users/me and returns user/version', async () => {
    const user = { id: 1, username: 'alice' };
    mockFetch(
      jsonResponse({ response: { INSTANCE_VERSION: 'v2.18.0' } }),
      jsonResponse({ response: user }),
    );
    const result = await testConnection(client);
    expect(result.version).toBe('v2.18.0');
    expect(result.user.id).toBe(1);
  });

  it('revokes app sessions with DELETE /api/v1/session', async () => {
    const fetchMock = mockFetch(jsonResponse({ response: 'Session revoked.' }));
    await revokeSession(client);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/session');
    expect(init.method).toBe('DELETE');
  });
});
