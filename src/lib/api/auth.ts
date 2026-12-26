import { z } from 'zod';
import type { ServerConfig, User } from '@/types';
import { ApiClient } from './client';
import {
  configSchema,
  parseWithSchema,
  responseSchema,
  userSchema,
} from './schemas';

const sessionTokenSchema = responseSchema(
  z.object({ token: z.string().min(1) }).passthrough(),
);

export interface PasswordLoginInput {
  username: string;
  password: string;
  code?: string;
  sessionName?: string;
}

/**
 * Exchanges username/password for a long-lived Linkwarden app session token.
 * The password is sent once and never stored by Linkdrop.
 */
export async function loginWithPassword(
  baseUrl: string,
  input: PasswordLoginInput,
): Promise<string> {
  const body: Record<string, string> = {
    username: input.username.trim(),
    password: input.password,
    sessionName: input.sessionName?.trim() || 'Linkdrop Browser Extension',
  };
  if (input.code?.trim()) body.code = input.code.trim();
  const client = new ApiClient({ baseUrl });
  const raw = await client.requestJson('/api/v1/session', {
    method: 'POST',
    body,
  });
  const parsed = parseWithSchema(sessionTokenSchema, raw, 'signing in');
  return parsed.response.token;
}

export async function fetchConfig(client: ApiClient): Promise<ServerConfig> {
  const raw = await client.requestJson('/api/v1/config');
  return parseWithSchema(
    responseSchema(configSchema),
    raw,
    'reading server information',
  ).response;
}

export async function fetchCurrentUser(client: ApiClient): Promise<User> {
  const raw = await client.requestJson('/api/v1/users/me');
  return parseWithSchema(responseSchema(userSchema), raw, 'loading your account')
    .response;
}

export interface ConnectionTestResult {
  user: User;
  version: string | null;
}

export async function testConnection(client: ApiClient): Promise<ConnectionTestResult> {
  const [config, user] = await Promise.all([
    fetchConfig(client),
    fetchCurrentUser(client),
  ]);
  return {
    user,
    version: config.INSTANCE_VERSION ?? null,
  };
}

/** Revokes only app sessions created via /api/v1/session, never API keys. */
export async function revokeSession(client: ApiClient): Promise<void> {
  await client.requestJson('/api/v1/session', { method: 'DELETE' });
}
