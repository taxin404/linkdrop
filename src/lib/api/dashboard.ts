import { z } from 'zod';
import type { Link } from '@/types';
import type { ApiClient } from './client';
import {
  linkSchema,
  parseWithSchema,
  responseSchema,
} from './schemas';

/** GET /api/v1/dashboard returns recent + pinned links for the overview. */
export async function fetchDashboard(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<Link[]> {
  const raw = await client.requestJson('/api/v1/dashboard', { signal });
  return parseWithSchema(
    responseSchema(z.array(linkSchema)),
    raw,
    'loading the dashboard',
  ).response;
}
