import { z } from 'zod';
import {
  DEFAULT_PREFERENCES,
  type ConnectionSettings,
  type PendingUiIntent,
  type Preferences,
} from '@/types';

export const STORAGE_KEYS = {
  connection: 'linkdrop.connection',
  preferences: 'linkdrop.preferences',
  pendingUiIntent: 'linkdrop.pendingUiIntent',
} as const;

export interface StorageAreaLike {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

async function defaultStorageArea(): Promise<StorageAreaLike> {
  const { browser } = await import('wxt/browser');
  return browser.storage.local as unknown as StorageAreaLike;
}

const connectionSchema = z.object({
  serverUrl: z.string().min(1),
  token: z.string().min(1),
  authMethod: z.enum(['token', 'session']),
  userId: z.number().int().nullable(),
  username: z.string().nullable(),
  displayName: z.string().nullable(),
  serverVersion: z.string().nullable(),
  allowHttp: z.boolean(),
});

const preferencesSchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']).catch('system').default('system'),
    layout: z.enum(['grid', 'list']).catch('grid').default('grid'),
    gridDensity: z
      .enum(['comfortable', 'compact'])
      .catch('comfortable')
      .default('comfortable'),
    showThumbnails: z.boolean().catch(true).default(true),
    activeView: z
      .enum(['library', 'collections', 'favourites', 'settings'])
      .catch('library')
      .default('library'),
    selectedCollectionId: z
      .number()
      .int()
      .nullable()
      .catch(null)
      .default(null),
    selectedTagId: z.number().int().nullable().catch(null).default(null),
    sort: z
      .union([
        z.literal(0),
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
      ])
      .catch(0)
      .default(0),
    defaultCollectionId: z
      .number()
      .int()
      .nullable()
      .catch(null)
      .default(null),
    defaultTags: z
      .array(z.string())
      .catch([])
      .default([]),
    duplicateDetection: z.boolean().catch(true).default(true),
    confirmDelete: z.boolean().catch(true).default(true),
    autoFetchMetadata: z.boolean().catch(true).default(true),
    saveAction: z
      .enum(['quick-save', 'instant'])
      .catch('quick-save')
      .default('quick-save'),
  })
  .strip();

function stripUndefined<T extends Record<string, unknown>>(value: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) (out as Record<string, unknown>)[key] = item;
  }
  return out;
}

export async function loadConnection(
  storage?: StorageAreaLike,
): Promise<ConnectionSettings | null> {
  const area = storage ?? (await defaultStorageArea());
  const data = await area.get(STORAGE_KEYS.connection);
  const raw = data[STORAGE_KEYS.connection];
  if (!raw) return null;
  const parsed = connectionSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

export async function saveConnection(
  connection: ConnectionSettings,
  storage?: StorageAreaLike,
): Promise<void> {
  const area = storage ?? (await defaultStorageArea());
  await area.set({ [STORAGE_KEYS.connection]: connection });
}

export async function clearConnection(storage?: StorageAreaLike): Promise<void> {
  const area = storage ?? (await defaultStorageArea());
  await area.remove(STORAGE_KEYS.connection);
}

export async function loadPreferences(
  storage?: StorageAreaLike,
): Promise<Preferences> {
  const area = storage ?? (await defaultStorageArea());
  const data = await area.get(STORAGE_KEYS.preferences);
  const raw = data[STORAGE_KEYS.preferences];
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES };
  const parsed = preferencesSchema.safeParse(raw);
  if (!parsed.success) return { ...DEFAULT_PREFERENCES };
  return parsed.data;
}

export async function savePreferences(
  patch: Partial<Preferences>,
  storage?: StorageAreaLike,
): Promise<Preferences> {
  const area = storage ?? (await defaultStorageArea());
  const current = await loadPreferences(area);
  const next = preferencesSchema.parse({ ...current, ...stripUndefined(patch) });
  await area.set({ [STORAGE_KEYS.preferences]: next });
  return next;
}

export const PENDING_INTENT_MAX_AGE_MS = 45_000;

export async function savePendingIntent(
  intent: PendingUiIntent,
  storage?: StorageAreaLike,
): Promise<void> {
  const area = storage ?? (await defaultStorageArea());
  await area.set({ [STORAGE_KEYS.pendingUiIntent]: intent });
}

export async function consumePendingIntent(
  now = Date.now(),
  storage?: StorageAreaLike,
): Promise<PendingUiIntent | null> {
  const area = storage ?? (await defaultStorageArea());
  const data = await area.get(STORAGE_KEYS.pendingUiIntent);
  const raw = data[STORAGE_KEYS.pendingUiIntent];
  if (!raw || typeof raw !== 'object') return null;
  const intent = raw as Partial<PendingUiIntent>;
  if (
    (intent.type !== 'quick-save' && intent.type !== 'focus-search') ||
    typeof intent.createdAt !== 'number'
  ) {
    await area.remove(STORAGE_KEYS.pendingUiIntent);
    return null;
  }
  await area.set({ [STORAGE_KEYS.pendingUiIntent]: null });
  if (now - intent.createdAt > PENDING_INTENT_MAX_AGE_MS) return null;
  return { type: intent.type, createdAt: intent.createdAt };
}
