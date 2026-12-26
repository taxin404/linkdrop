import { z } from 'zod';
import { ApiError } from './errors';

const nullableString = z
  .string()
  .nullish()
  .transform((v) => v ?? null);

export const ownerSummarySchema = z
  .object({
    id: z.number(),
    name: nullableString.optional(),
    username: nullableString.optional(),
    image: nullableString.optional(),
  })
  .passthrough();

export const tagSchema = z
  .object({
    id: z.number(),
    name: z.string(),
    ownerId: z.number().optional(),
    _count: z.object({ links: z.number() }).optional(),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
  })
  .passthrough();

export const collectionSummarySchema = z
  .object({
    id: z.number(),
    name: z.string(),
    ownerId: z.number(),
    description: z
      .string()
      .nullish()
      .transform((v) => v ?? '')
      .optional(),
    color: z
      .string()
      .nullish()
      .transform((v) => v ?? '#6366f1')
      .optional(),
    icon: nullableString.optional(),
    iconWeight: nullableString.optional(),
    parentId: z
      .number()
      .int()
      .nullish()
      .transform((v) => v ?? null)
      .optional(),
    isPublic: z.boolean().optional(),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
  })
  .passthrough();

export const linkSchema = z
  .object({
    id: z.number(),
    name: z
      .string()
      .nullish()
      .transform((v) => v ?? ''),
    url: nullableString,
    description: z
      .string()
      .nullish()
      .transform((v) => v ?? ''),
    type: z
      .string()
      .nullish()
      .transform((v) => v ?? 'url'),
    icon: nullableString.optional(),
    iconWeight: nullableString.optional(),
    color: nullableString.optional(),
    image: nullableString.optional(),
    preview: nullableString.optional(),
    pdf: nullableString.optional(),
    readable: nullableString.optional(),
    monolith: nullableString.optional(),
    metaDescription: nullableString.optional(),
    lastPreserved: nullableString.optional(),
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
    collectionId: z.number(),
    collection: collectionSummarySchema,
    tags: z.array(tagSchema).default([]),
    pinnedBy: z.array(z.object({ id: z.number() }).passthrough()).optional(),
  })
  .passthrough();

export const collectionMemberSchema = z
  .object({
    userId: z.number(),
    canCreate: z.boolean(),
    canUpdate: z.boolean(),
    canDelete: z.boolean(),
    collectionId: z.number().optional(),
    user: ownerSummarySchema.optional(),
  })
  .passthrough();

export const collectionSchema = z
  .object({
    id: z.number(),
    name: z.string(),
    description: z
      .string()
      .nullish()
      .transform((v) => v ?? ''),
    color: z
      .string()
      .nullish()
      .transform((v) => v ?? '#6366f1'),
    icon: nullableString.optional(),
    iconWeight: nullableString.optional(),
    parentId: z
      .number()
      .int()
      .nullish()
      .transform((v) => v ?? null)
      .optional()
      .transform((v) => v ?? null),
    parent: z
      .object({ id: z.number(), name: z.string() })
      .passthrough()
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    isPublic: z.boolean().default(false),
    ownerId: z.number(),
    createdById: z.number().nullable().optional(),
    members: z.array(collectionMemberSchema).default([]),
    _count: z
      .object({ links: z.number() })
      .default({ links: 0 }),
    createdAt: z.string().default(''),
    updatedAt: z.string().default(''),
  })
  .passthrough();

export const userSchema = z
  .object({
    id: z.number(),
    uuid: z.string().optional(),
    name: nullableString.optional(),
    username: nullableString.optional(),
    email: nullableString.optional(),
    image: nullableString.optional(),
    preventDuplicateLinks: z.boolean().optional(),
  })
  .passthrough();

export const configSchema = z
  .object({
    INSTANCE_VERSION: nullableString.optional(),
    DEMO: z.boolean().nullish(),
    DISABLE_REGISTRATION: z.boolean().nullish(),
    AI_ENABLED: z.boolean().nullish(),
  })
  .passthrough();

export const linksPageSchema = z
  .object({
    data: z.union([
      z
        .object({
          links: z.array(linkSchema),
          nextCursor: z
            .number()
            .nullish()
            .transform((v) => v ?? null),
        })
        .passthrough(),
      // Meilisearch empty results come back as `data: []` in Linkwarden v2.18.
      z.array(z.unknown()).transform(() => ({ links: [], nextCursor: null })),
    ]),
    success: z.boolean().optional(),
    message: z.string().optional(),
  })
  .passthrough()
  .transform((v) => v.data);

export const tagsPageSchema = z
  .object({
    data: z.object({
      tags: z.array(tagSchema),
      nextCursor: z
        .number()
        .nullish()
        .transform((v) => v ?? null),
    }),
    success: z.boolean().optional(),
    message: z.string().optional(),
  })
  .passthrough()
  .transform((v) => v.data);

export function responseSchema<T extends z.ZodTypeAny>(schema: T) {
  return z.object({ response: schema }).passthrough();
}

export function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
  context: string,
): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const first = result.error.issues[0];
    const location = first?.path.join('.') || 'response';
    throw new ApiError(
      `Linkwarden returned an unexpected response while ${context} (${location}). Make sure the server is Linkwarden v2.18 or newer.`,
      { kind: 'invalid_response' },
    );
  }
  return result.data;
}
