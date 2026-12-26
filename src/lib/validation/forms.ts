import { z } from 'zod';
import { isSaveableUrl } from './url';

const tagName = z
  .string()
  .trim()
  .min(1, 'Tag cannot be empty')
  .max(50, 'Tags must be 50 characters or fewer');

function normalizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

const tagsField = z
  .array(tagName)
  .optional()
  .transform((tags) => normalizeTags(tags ?? []));

const nameField = z
  .string()
  .trim()
  .min(1, 'Title is required')
  .max(2048, 'Title must be 2048 characters or fewer');

const descriptionField = z
  .string()
  .trim()
  .max(2048, 'Description must be 2048 characters or fewer')
  .optional()
  .transform((v) => v ?? '');

const urlField = z
  .string()
  .trim()
  .max(2048, 'URL must be 2048 characters or fewer')
  .refine((v) => v === '' || isSaveableUrl(v), 'Enter a valid http(s) URL');

export const quickSaveFormSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'URL is required')
    .max(2048)
    .refine(isSaveableUrl, 'This page cannot be saved (only http and https pages).'),
  title: nameField,
  description: descriptionField,
  collectionId: z.number().int().nullable().optional().transform((v) => v ?? null),
  tags: tagsField,
});

export type QuickSaveFormValues = z.input<typeof quickSaveFormSchema>;
export type QuickSaveFormData = z.output<typeof quickSaveFormSchema>;

export const bookmarkFormSchema = z.object({
  title: nameField,
  url: urlField,
  description: descriptionField,
  collectionId: z.number().int().nullable().optional().transform((v) => v ?? null),
  tags: tagsField,
  pinned: z.boolean().optional().transform((v) => Boolean(v)),
});

export type BookmarkFormData = z.output<typeof bookmarkFormSchema>;

export const collectionFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(2048, 'Name must be 2048 characters or fewer'),
  description: z
    .string()
    .trim()
    .max(2048, 'Description must be 2048 characters or fewer')
    .optional()
    .transform((v) => v ?? ''),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Pick a valid color')
    .optional()
    .transform((v) => v ?? '#6366f1'),
  icon: z
    .string()
    .trim()
    .max(50)
    .nullable()
    .optional()
    .transform((v) => v || null),
  parentId: z.number().int().nullable().optional().transform((v) => v ?? null),
});

export type CollectionFormData = z.output<typeof collectionFormSchema>;

export const tagFormSchema = z.object({
  name: tagName,
});

export const settingsServerSchema = z.object({
  serverUrl: z.string().trim().min(1, 'Server URL is required'),
  token: z.string().trim().min(1, 'Access token is required'),
});
