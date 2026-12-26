import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, EMPTY_CONNECTION } from '@/types';
import {
  STORAGE_KEYS,
  consumePendingIntent,
  loadConnection,
  loadPreferences,
  saveConnection,
  savePendingIntent,
  savePreferences,
  type StorageAreaLike,
} from '@/lib/storage/storage';

function fakeStorage(initial: Record<string, unknown> = {}): StorageAreaLike & {
  data: Record<string, unknown>;
} {
  const data: Record<string, unknown> = { ...initial };
  return {
    data,
    async get(keys: string | string[] | null) {
      if (keys == null) return { ...data };
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const key of list) {
        if (key in data) out[key] = structuredClone(data[key]);
      }
      return out;
    },
    async set(items: Record<string, unknown>) {
      for (const [key, value] of Object.entries(items)) {
        data[key] = structuredClone(value);
      }
    },
    async remove(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const key of list) delete data[key];
    },
  };
}

describe('storage', () => {
  it('returns null connection when unset', async () => {
    expect(await loadConnection(fakeStorage())).toBeNull();
  });

  it('saves and loads connection settings', async () => {
    const storage = fakeStorage();
    const connection = {
      ...EMPTY_CONNECTION,
      serverUrl: 'https://lw.example',
      token: 'tok_abc',
      userId: 1,
      username: 'alice',
      displayName: 'Alice',
      authMethod: 'session' as const,
      serverVersion: 'v2.18.0',
    };
    await saveConnection(connection, storage);
    expect(await loadConnection(storage)).toEqual(connection);
    expect(storage.data[STORAGE_KEYS.connection]).toBeTruthy();
  });

  it('returns null for corrupted connection data', async () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.connection]: { serverUrl: 123, token: null },
    });
    expect(await loadConnection(storage)).toBeNull();
  });

  it('loads default preferences when unset', async () => {
    expect(await loadPreferences(fakeStorage())).toEqual(DEFAULT_PREFERENCES);
  });

  it('merges stored preferences with defaults and falls back on invalid fields', async () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.preferences]: {
        theme: 'neon',
        layout: 'list',
        sort: 99,
        showThumbnails: false,
        extraOldKey: true,
      },
    });
    const prefs = await loadPreferences(storage);
    expect(prefs.theme).toBe('system');
    expect(prefs.layout).toBe('list');
    expect(prefs.sort).toBe(0);
    expect(prefs.showThumbnails).toBe(false);
    expect(prefs).toEqual({ ...DEFAULT_PREFERENCES, layout: 'list', showThumbnails: false });
  });

  it('persists preference updates', async () => {
    const storage = fakeStorage();
    const updated = await savePreferences({ theme: 'dark', layout: 'list' }, storage);
    expect(updated.theme).toBe('dark');
    expect(updated.layout).toBe('list');
    expect((await loadPreferences(storage)).theme).toBe('dark');
  });

  it('stores and consumes fresh pending UI intents once', async () => {
    const storage = fakeStorage();
    await savePendingIntent({ type: 'focus-search', createdAt: 1000 }, storage);
    expect(await consumePendingIntent(2000, storage)).toEqual({
      type: 'focus-search',
      createdAt: 1000,
    });
    expect(await consumePendingIntent(2001, storage)).toBeNull();
  });

  it('discards stale pending UI intents', async () => {
    const storage = fakeStorage();
    await savePendingIntent({ type: 'quick-save', createdAt: 1000 }, storage);
    expect(await consumePendingIntent(1000 + 60_000, storage)).toBeNull();
    expect(storage.data[STORAGE_KEYS.pendingUiIntent]).toBeNull();
  });
});
