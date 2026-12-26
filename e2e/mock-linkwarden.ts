import http from 'node:http';
import type { AddressInfo } from 'node:net';

export const MOCK_PREVIEW_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312e81"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
<rect width="640" height="360" fill="url(#g)"/>
<rect x="70" y="55" width="500" height="250" rx="18" fill="#ffffff" fill-opacity="0.94"/>
<rect x="70" y="55" width="500" height="42" rx="18" fill="#e2e8f0"/>
<circle cx="98" cy="76" r="7" fill="#ef4444"/><circle cx="120" cy="76" r="7" fill="#f59e0b"/><circle cx="142" cy="76" r="7" fill="#10b981"/>
<rect x="105" y="125" width="190" height="20" rx="6" fill="#1e293b"/>
<rect x="105" y="160" width="410" height="11" rx="4" fill="#94a3b8"/>
<rect x="105" y="182" width="370" height="11" rx="4" fill="#cbd5e1"/>
<rect x="105" y="204" width="320" height="11" rx="4" fill="#cbd5e1"/>
<rect x="105" y="242" width="120" height="30" rx="9" fill="#6366f1"/>
<rect x="240" y="242" width="110" height="30" rx="9" fill="#e2e8f0"/>
</svg>`;

export const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

export interface MockTag {
  id: number;
  name: string;
  ownerId: number;
  createdAt: string;
  updatedAt: string;
}

export interface MockMember {
  userId: number;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface MockCollection {
  id: number;
  name: string;
  description: string;
  color: string;
  icon: string | null;
  iconWeight: string | null;
  parentId: number | null;
  isPublic: boolean;
  ownerId: number;
  members: MockMember[];
  createdAt: string;
  updatedAt: string;
}

export interface MockLink {
  id: number;
  name: string;
  url: string | null;
  description: string;
  type: string;
  icon: string | null;
  iconWeight: string | null;
  color: string | null;
  image: string | null;
  preview: string | null;
  pdf: string | null;
  readable: string | null;
  monolith: string | null;
  metaDescription: string | null;
  lastPreserved: string | null;
  createdAt: string;
  updatedAt: string;
  collectionId: number;
  tagIds: number[];
  pinned: boolean;
}

export interface RecordedRequest {
  method: string;
  path: string;
  query: string;
  authorization?: string;
  body?: unknown;
}

export interface MockState {
  tokens: Set<string>;
  user: { id: number; username: string; name: string };
  collections: MockCollection[];
  tags: MockTag[];
  links: MockLink[];
  nextId: number;
  requests: RecordedRequest[];
  rejectAuth: boolean;
  pageSize: number;
  sessionRevoked: boolean;
}

const NOW = '2026-01-01T00:00:00.000Z';

export function createInitialState(): MockState {
  const state: MockState = {
    tokens: new Set(['e2e-token', 'e2e-session-token']),
    user: { id: 1, username: 'e2e', name: 'E2E User' },
    collections: [
      {
        id: 1,
        name: 'Inbox',
        description: 'Default collection',
        color: '#6366f1',
        icon: 'inbox',
        iconWeight: '2',
        parentId: null,
        isPublic: false,
        ownerId: 1,
        members: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 2,
        name: 'Work',
        description: 'Work things',
        color: '#0ea5e9',
        icon: 'briefcase',
        iconWeight: '2',
        parentId: null,
        isPublic: false,
        ownerId: 1,
        members: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 3,
        name: 'Design',
        description: 'Nested under Work',
        color: '#ec4899',
        icon: 'star',
        iconWeight: '2',
        parentId: 2,
        isPublic: false,
        ownerId: 1,
        members: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 4,
        name: 'Shared',
        description: 'Shared with a teammate',
        color: '#10b981',
        icon: 'folder',
        iconWeight: '2',
        parentId: null,
        isPublic: false,
        ownerId: 1,
        members: [
          { userId: 2, canCreate: true, canUpdate: true, canDelete: false },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    tags: [
      { id: 1, name: 'design', ownerId: 1, createdAt: NOW, updatedAt: NOW },
      { id: 2, name: 'react', ownerId: 1, createdAt: NOW, updatedAt: NOW },
      { id: 3, name: 'rust', ownerId: 1, createdAt: NOW, updatedAt: NOW },
    ],
    links: [
      {
        id: 1,
        name: 'Rust Programming Language',
        url: 'https://www.rust-lang.org/',
        description: 'A language empowering everyone to build reliable software.',
        type: 'url',
        icon: null,
        iconWeight: null,
        color: null,
        image: null,
        preview: null,
        pdf: null,
        readable: null,
        monolith: null,
        metaDescription: null,
        lastPreserved: NOW,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: NOW,
        collectionId: 1,
        tagIds: [3],
        pinned: true,
      },
      {
        id: 2,
        name: 'MDN Web Docs',
        url: 'https://developer.mozilla.org/',
        description: 'Resources for developers, by developers.',
        type: 'url',
        icon: null,
        iconWeight: null,
        color: null,
        image: null,
        preview: 'unavailable',
        pdf: null,
        readable: null,
        monolith: null,
        metaDescription: null,
        lastPreserved: NOW,
        createdAt: '2026-01-02T00:00:00.000Z',
        updatedAt: NOW,
        collectionId: 2,
        tagIds: [2],
        pinned: false,
      },
      {
        id: 3,
        name: 'Figma Community',
        url: 'https://www.figma.com/community',
        description: 'Design resources and templates.',
        type: 'url',
        icon: null,
        iconWeight: null,
        color: null,
        image: null,
        preview: 'unavailable',
        pdf: null,
        readable: null,
        monolith: null,
        metaDescription: null,
        lastPreserved: NOW,
        createdAt: '2026-01-03T00:00:00.000Z',
        updatedAt: NOW,
        collectionId: 3,
        tagIds: [1],
        pinned: false,
      },
      {
        id: 4,
        name: 'Linkwarden Docs',
        url: 'https://docs.linkwarden.app/',
        description: 'Documentation for Linkwarden.',
        type: 'url',
        icon: null,
        iconWeight: null,
        color: null,
        image: 'archives/4/4.png',
        preview: 'archives/preview/4/4.jpeg',
        pdf: null,
        readable: null,
        monolith: null,
        metaDescription: null,
        lastPreserved: NOW,
        createdAt: '2026-01-04T00:00:00.000Z',
        updatedAt: NOW,
        collectionId: 4,
        tagIds: [1, 2],
        pinned: true,
      },
    ],
    nextId: 100,
    requests: [],
    rejectAuth: false,
    pageSize: 2,
    sessionRevoked: false,
  };
  return state;
}

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  };
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    ...corsHeaders(),
    ...extraHeaders,
  });
  res.end(payload);
}

async function readBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function startMockServer(): Promise<{
  url: string;
  state: MockState;
  close: () => Promise<void>;
}> {
  const state = createInitialState();

  const findCollection = (id: number) =>
    state.collections.find((c) => c.id === id);
  const findLink = (id: number) => state.links.find((l) => l.id === id);
  const findTag = (id: number) => state.tags.find((t) => t.id === id);
  const tagByName = (name: string) =>
    state.tags.find((t) => t.name.toLowerCase() === name.toLowerCase());

  const ensureTag = (name: string): MockTag => {
    const existing = tagByName(name);
    if (existing) return existing;
    const tag: MockTag = {
      id: state.nextId++,
      name: name.trim(),
      ownerId: 1,
      createdAt: NOW,
      updatedAt: NOW,
    };
    state.tags.push(tag);
    return tag;
  };

  const canAccessCollection = (c: MockCollection) =>
    c.ownerId === 1 || c.members.some((m) => m.userId === 1);

  const serializeCollection = (c: MockCollection) => {
    const parent = c.parentId ? findCollection(c.parentId) : null;
    return {
      ...c,
      parent: parent ? { id: parent.id, name: parent.name } : null,
      members: c.members.map((m) => ({
        ...m,
        collectionId: c.id,
        user: { id: m.userId, username: 'maya', name: 'Maya' },
      })),
      _count: { links: state.links.filter((l) => l.collectionId === c.id).length },
    };
  };

  const serializeTag = (tag: MockTag) => ({
    ...tag,
    _count: { links: state.links.filter((l) => l.tagIds.includes(tag.id)).length },
  });

  const serializeLink = (link: MockLink) => {
    const collection = findCollection(link.collectionId) ?? state.collections[0]!;
    const { tagIds, pinned, ...rest } = link;
    const tags = tagIds
      .map((id) => findTag(id))
      .filter((t): t is MockTag => Boolean(t))
      .map((t) => ({ ...t, _count: { links: state.links.filter((l) => l.tagIds.includes(t.id)).length } }));
    const collectionSummary = serializeCollection(collection);
    return {
      ...rest,
      collectionId: collection.id,
      collection: collectionSummary,
      tags,
      pinnedBy: pinned ? [{ id: 1 }] : [],
    };
  };

  const serializeUser = () => ({
    ...state.user,
    uuid: '00000000-0000-4000-8000-000000000001',
    preventDuplicateLinks: false,
  });

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const parsedUrl = new URL(req.url ?? '/', 'http://mock.local');
    const pathname = parsedUrl.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, corsHeaders());
      res.end();
      return;
    }

    if (method === 'GET' && pathname === '/fixture') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        ...corsHeaders(),
      });
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"><title>Fixture Article</title><meta name="description" content="Fixture page description for quick save tests."></head><body><h1>Fixture Article</h1><p>Hello world</p></body></html>',
      );
      return;
    }

    const authorization = req.headers.authorization;
    const body = method === 'GET' || method === 'DELETE' ? await readBody(req) : await readBody(req);
    state.requests.push({
      method,
      path: pathname,
      query: parsedUrl.search,
      authorization,
      body,
    });

    if (method === 'GET' && pathname === '/api/v1/getFavicon') {
      res.writeHead(204, corsHeaders());
      res.end();
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/config') {
      sendJson(res, 200, {
        response: { INSTANCE_VERSION: 'v2.18.0', DEMO: null, AI_ENABLED: null },
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/v1/session') {
      const data = body as { username?: string; password?: string };
      if (data?.username === 'e2e' && data?.password === 'password123') {
        state.tokens.add('e2e-session-token');
        sendJson(res, 200, { response: { token: 'e2e-session-token' } });
      } else {
        sendJson(res, 400, {
          response: 'Invalid credentials. Check your username and password.',
        });
      }
      return;
    }

    if (method === 'DELETE' && pathname === '/api/v1/session') {
      state.tokens.delete('e2e-session-token');
      state.sessionRevoked = true;
      sendJson(res, 200, { response: 'Session revoked.' });
      return;
    }

    const isPreview =
      method === 'GET' && pathname.startsWith('/api/v1/archives/');
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : null;
    const authorized =
      !state.rejectAuth && token != null && state.tokens.has(token);

    if (
      pathname.startsWith('/api/v1/') &&
      pathname !== '/api/v1/config' &&
      pathname !== '/api/v1/session' &&
      pathname !== '/api/v1/getFavicon' &&
      !isPreview &&
      !authorized
    ) {
      sendJson(res, 401, { response: 'You must be logged in.' });
      return;
    }

    if (isPreview) {
      if (!authorized) {
        sendJson(res, 401, { response: 'You must be logged in.' });
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'private, max-age=3600',
        ...corsHeaders(),
      });
      res.end(MOCK_PREVIEW_SVG);
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/users/me') {
      sendJson(res, 200, { response: serializeUser() });
      return;
    }

    if (method === 'GET' && pathname === '/api/v1/search') {
      const sort = Number(parsedUrl.searchParams.get('sort') ?? '0');
      const collectionId = parsedUrl.searchParams.get('collectionId');
      const tagId = parsedUrl.searchParams.get('tagId');
      const pinnedOnly = parsedUrl.searchParams.get('pinnedOnly') === 'true';
      const q = (parsedUrl.searchParams.get('searchQueryString') ?? '')
        .trim()
        .toLowerCase();
      const cursor = Number(parsedUrl.searchParams.get('cursor') ?? '0') || 0;

      let results = [...state.links].filter((link) =>
        canAccessCollection(findCollection(link.collectionId)!),
      );
      if (collectionId) {
        results = results.filter((l) => l.collectionId === Number(collectionId));
      }
      if (tagId) {
        results = results.filter((l) => l.tagIds.includes(Number(tagId)));
      }
      if (pinnedOnly) results = results.filter((l) => l.pinned);
      if (q) {
        results = results.filter((l) => {
          const tagNames = l.tagIds
            .map((id) => findTag(id)?.name ?? '')
            .join(' ');
          return [l.name, l.url ?? '', l.description, tagNames]
            .join(' ')
            .toLowerCase()
            .includes(q);
        });
      }
      if (sort === 1) results.sort((a, b) => a.id - b.id);
      else if (sort === 2) results.sort((a, b) => a.name.localeCompare(b.name));
      else if (sort === 3) results.sort((a, b) => b.name.localeCompare(a.name));
      else results.sort((a, b) => b.id - a.id);

      if (results.length === 0) {
        sendJson(res, 200, { data: [], success: true, message: 'Nothing found.' });
        return;
      }
      const page = results.slice(cursor, cursor + state.pageSize);
      const nextCursor =
        cursor + state.pageSize < results.length ? cursor + state.pageSize : null;
      sendJson(res, 200, {
        data: { links: page.map(serializeLink), nextCursor },
        success: true,
        message: 'Success',
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/v1/links') {
      const data = body as {
        url?: string;
        name?: string;
        description?: string;
        collection?: { id?: number; name?: string };
        tags?: Array<{ name: string }>;
      };
      if (!data?.url || !/^https?:\/\//i.test(data.url)) {
        sendJson(res, 400, { response: 'Error: Invalid url [url]' });
        return;
      }
      let collection: MockCollection | undefined;
      if (data.collection?.id) {
        collection = findCollection(data.collection.id);
        if (!collection || !canAccessCollection(collection)) {
          sendJson(res, 400, { response: 'Collection is not accessible.' });
          return;
        }
      } else {
        collection = state.collections.find((c) => c.name === 'Unorganized');
        if (!collection) {
          collection = {
            id: state.nextId++,
            name: 'Unorganized',
            description: '',
            color: '#6366f1',
            icon: null,
            iconWeight: null,
            parentId: null,
            isPublic: false,
            ownerId: 1,
            members: [],
            createdAt: NOW,
            updatedAt: NOW,
          };
          state.collections.push(collection);
        }
      }
      const tagIds = (data.tags ?? [])
        .map((t) => t.name.trim())
        .filter(Boolean)
        .map((name) => ensureTag(name).id);
      const host = (() => {
        try {
          return new URL(data.url as string).hostname.replace(/^www\./, '');
        } catch {
          return data.url;
        }
      })();
      const now = new Date().toISOString();
      const link: MockLink = {
        id: state.nextId++,
        name: data.name?.trim() || host || data.url,
        url: data.url,
        description: data.description?.trim() || '',
        type: 'url',
        icon: null,
        iconWeight: null,
        color: null,
        image: null,
        preview: 'unavailable',
        pdf: null,
        readable: null,
        monolith: null,
        metaDescription: null,
        lastPreserved: now,
        createdAt: now,
        updatedAt: now,
        collectionId: collection.id,
        tagIds: [...new Set(tagIds)],
        pinned: false,
      };
      state.links.push(link);
      sendJson(res, 200, { response: serializeLink(link) });
      return;
    }

    if (method === 'PUT' && pathname === '/api/v1/links') {
      const data = body as {
        links?: Array<{ id: number }>;
        removePreviousTags?: boolean;
        newData?: {
          tags?: Array<{ name: string }>;
          collectionId?: number;
        };
      };
      const ids = data.links?.map((l) => l.id) ?? [];
      let failed = false;
      for (const id of ids) {
        const link = findLink(id);
        if (!link) {
          failed = true;
          continue;
        }
        if (data.newData?.collectionId != null) {
          const target = findCollection(data.newData.collectionId);
          if (!target || target.ownerId !== 1) {
            failed = true;
            continue;
          }
          link.collectionId = target.id;
        }
        const names = (data.newData?.tags ?? [])
          .map((t) => t.name.trim())
          .filter(Boolean);
        const newIds = names.map((name) => ensureTag(name).id);
        link.tagIds = data.removePreviousTags
          ? [...new Set(newIds)]
          : [...new Set([...link.tagIds, ...newIds])];
        link.updatedAt = new Date().toISOString();
      }
      if (failed) {
        sendJson(res, 400, { response: 'Some links failed to update' });
      } else {
        sendJson(res, 200, { response: 'All links updated successfully' });
      }
      return;
    }

    if (method === 'DELETE' && pathname === '/api/v1/links') {
      const data = body as { linkIds?: number[] };
      const ids = new Set(data.linkIds ?? []);
      const before = state.links.length;
      state.links = state.links.filter((l) => !ids.has(l.id));
      sendJson(res, 200, { response: { count: before - state.links.length } });
      return;
    }

    const linkMatch = pathname.match(/^\/api\/v1\/links\/(\d+)$/);
    if (linkMatch) {
      const id = Number(linkMatch[1]);
      const link = findLink(id);
      if (!link) {
        sendJson(res, 404, { response: 'Link not found.' });
        return;
      }
      if (method === 'GET') {
        sendJson(res, 200, { response: serializeLink(link) });
        return;
      }
      if (method === 'PUT') {
        const data = body as Record<string, any>;
        if (
          !data ||
          typeof data.id !== 'number' ||
          !('name' in data) ||
          !('url' in data) ||
          !('description' in data) ||
          typeof data.collection?.id !== 'number' ||
          typeof data.collection?.ownerId !== 'number' ||
          !Array.isArray(data.tags)
        ) {
          sendJson(res, 400, { response: 'Error: Invalid input [tags]' });
          return;
        }
        const target = findCollection(data.collection.id);
        if (!target || target.ownerId !== data.collection.ownerId) {
          sendJson(res, 401, { response: 'Target collection does not match the data.' });
          return;
        }
        link.name = data.name ?? '';
        link.url = data.url ?? null;
        link.description = data.description ?? '';
        link.icon = data.icon ?? null;
        link.iconWeight = data.iconWeight ?? null;
        link.color = data.color ?? null;
        link.collectionId = target.id;
        link.tagIds = (data.tags as Array<{ name: string }>).map(
          (t) => ensureTag(t.name).id,
        );
        if (Array.isArray(data.pinnedBy)) {
          link.pinned = data.pinnedBy.some((p: { id?: number }) => p.id === 1);
        }
        link.updatedAt = new Date().toISOString();
        sendJson(res, 200, { response: serializeLink(link) });
        return;
      }
      if (method === 'DELETE') {
        state.links = state.links.filter((l) => l.id !== id);
        sendJson(res, 200, { response: serializeLink(link) });
        return;
      }
    }

    const archiveLinkMatch = pathname.match(/^\/api\/v1\/links\/(\d+)\/archive$/);
    if (archiveLinkMatch && method === 'PUT') {
      const link = findLink(Number(archiveLinkMatch[1]));
      if (!link) {
        sendJson(res, 404, { response: 'Link not found.' });
        return;
      }
      link.preview = null;
      sendJson(res, 200, { response: 'Link is being archived.' });
      return;
    }

    if (method === 'POST' && pathname === '/api/v1/archives') {
      sendJson(res, 200, { response: serializeLink(state.links[0]!) });
      return;
    }

    const archivePostMatch = pathname.match(/^\/api\/v1\/archives\/(\d+)$/);
    if (archivePostMatch && method === 'POST') {
      const link = findLink(Number(archivePostMatch[1]));
      if (!link) {
        sendJson(res, 404, { response: 'Link not found.' });
        return;
      }
      link.image = `archives/${link.collectionId}/${link.id}.png`;
      link.preview = `archives/preview/${link.collectionId}/${link.id}.jpeg`;
      sendJson(res, 200, { response: serializeLink(link) });
      return;
    }

    if (pathname === '/api/v1/collections') {
      if (method === 'GET') {
        sendJson(res, 200, {
          response: state.collections
            .filter(canAccessCollection)
            .map(serializeCollection),
        });
        return;
      }
      if (method === 'POST') {
        const data = body as Record<string, any>;
        if (!data?.name || typeof data.name !== 'string') {
          sendJson(res, 400, { response: 'Error: Name required [name]' });
          return;
        }
        const collection: MockCollection = {
          id: state.nextId++,
          name: data.name.trim(),
          description: data.description ?? '',
          color: data.color ?? '#6366f1',
          icon: data.icon ?? null,
          iconWeight: data.iconWeight ?? null,
          parentId: typeof data.parentId === 'number' ? data.parentId : null,
          isPublic: false,
          ownerId: 1,
          members: [],
          createdAt: NOW,
          updatedAt: NOW,
        };
        state.collections.push(collection);
        sendJson(res, 200, { response: serializeCollection(collection) });
        return;
      }
    }

    const collectionIdMatch = pathname.match(/^\/api\/v1\/collections\/(\d+)$/);
    if (collectionIdMatch) {
      const id = Number(collectionIdMatch[1]);
      const collection = findCollection(id);
      if (method === 'GET') {
        if (!collection || !canAccessCollection(collection)) {
          sendJson(res, 200, { response: null });
          return;
        }
        sendJson(res, 200, { response: serializeCollection(collection) });
        return;
      }
      if (method === 'PUT') {
        const data = body as Record<string, any>;
        if (!collection || collection.ownerId !== 1) {
          sendJson(res, 401, { response: 'Collection is not accessible.' });
          return;
        }
        if (
          !data ||
          typeof data.id !== 'number' ||
          typeof data.name !== 'string' ||
          !Array.isArray(data.members)
        ) {
          sendJson(res, 400, { response: 'Error: Invalid members [members]' });
          return;
        }
        collection.name = data.name.trim();
        collection.description = data.description ?? '';
        collection.color = data.color ?? collection.color;
        collection.icon = data.icon ?? null;
        collection.iconWeight = data.iconWeight ?? null;
        collection.isPublic =
          typeof data.isPublic === 'boolean' ? data.isPublic : collection.isPublic;
        collection.parentId =
          data.parentId === 'root' || data.parentId == null
            ? null
            : Number(data.parentId);
        collection.members = data.members.map((m: MockMember) => ({
          userId: m.userId,
          canCreate: Boolean(m.canCreate),
          canUpdate: Boolean(m.canUpdate),
          canDelete: Boolean(m.canDelete),
        }));
        collection.updatedAt = new Date().toISOString();
        sendJson(res, 200, { response: serializeCollection(collection) });
        return;
      }
      if (method === 'DELETE') {
        if (!collection) {
          sendJson(res, 404, { response: 'Collection not found.' });
          return;
        }
        const removeIds = new Set<number>([collection.id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const c of state.collections) {
            if (c.parentId != null && removeIds.has(c.parentId) && !removeIds.has(c.id)) {
              removeIds.add(c.id);
              changed = true;
            }
          }
        }
        state.collections = state.collections.filter((c) => !removeIds.has(c.id));
        state.links = state.links.filter((l) => !removeIds.has(l.collectionId));
        sendJson(res, 200, { response: serializeCollection(collection) });
        return;
      }
    }

    if (pathname === '/api/v1/tags') {
      if (method === 'GET') {
        const search = (parsedUrl.searchParams.get('search') ?? '').toLowerCase();
        const tags = state.tags
          .filter((t) => !search || t.name.toLowerCase().includes(search))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(serializeTag);
        sendJson(res, 200, {
          data: { tags, nextCursor: null },
          success: true,
          message: 'Success',
        });
        return;
      }
      if (method === 'POST') {
        const data = body as { tags?: Array<{ label: string }> };
        const created = (data?.tags ?? [])
          .map((t) => t.label.trim())
          .filter(Boolean)
          .map((name) => serializeTag(ensureTag(name)));
        sendJson(res, 200, { response: created });
        return;
      }
    }

    const tagIdMatch = pathname.match(/^\/api\/v1\/tags\/(\d+)$/);
    if (tagIdMatch) {
      const id = Number(tagIdMatch[1]);
      const tag = findTag(id);
      if (!tag) {
        sendJson(res, 404, { response: 'Tag not found.' });
        return;
      }
      if (method === 'PUT') {
        const data = body as { name?: string };
        if (!data?.name) {
          sendJson(res, 400, { response: 'Error: Name required [name]' });
          return;
        }
        if (
          state.tags.some(
            (t) => t.id !== id && t.name.toLowerCase() === data.name!.toLowerCase(),
          )
        ) {
          sendJson(res, 400, { response: 'Tag names should be unique.' });
          return;
        }
        tag.name = data.name.trim();
        tag.updatedAt = new Date().toISOString();
        sendJson(res, 200, { response: serializeTag(tag) });
        return;
      }
      if (method === 'DELETE') {
        state.tags = state.tags.filter((t) => t.id !== id);
        for (const l of state.links) {
          l.tagIds = l.tagIds.filter((tid) => tid !== id);
        }
        sendJson(res, 200, { response: serializeTag(tag) });
        return;
      }
    }

    sendJson(res, 404, { response: 'Route not found.' });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}`,
    state,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
