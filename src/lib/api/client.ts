import { ApiError, type ApiErrorKind } from './errors';

export interface ApiClientOptions {
  baseUrl: string;
  token?: string | null;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

const DEFAULT_ERROR_MESSAGES: Record<number, string> = {
  400: 'Linkwarden rejected the request.',
  401: 'Your Linkwarden session is invalid or expired. Reconnect in Settings.',
  403: 'You do not have permission to do that in Linkwarden.',
  404: 'That item was not found in Linkwarden.',
  409: 'Linkwarden says that item already exists.',
  429: 'Linkwarden is rate limiting requests. Please wait a moment and try again.',
};

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status >= 400 && status < 500) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
}

function sanitizeMessage(message: string, token?: string | null): string {
  let out = message.trim();
  if (token) {
    out = out.split(token).join('[redacted]');
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]');
  if (out.length > 300) out = `${out.slice(0, 297)}...`;
  return out;
}

function extractServerMessage(bodyText: string): string | null {
  if (!bodyText) return null;
  try {
    const parsed: unknown = JSON.parse(bodyText);
    if (typeof parsed === 'string') return parsed;
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.response === 'string') return obj.response;
      if (typeof obj.message === 'string') return obj.message;
      if (typeof obj.error === 'string') return obj.error;
      if (obj.error && typeof obj.error === 'object') {
        const nested = obj.error as Record<string, unknown>;
        if (typeof nested.message === 'string') return nested.message;
      }
    }
  } catch {
    // Not JSON; ignore and use the default message.
  }
  return null;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.max(0, Math.round((date - Date.now()) / 1000));
  }
  return undefined;
}

export class ApiClient {
  readonly baseUrl: string;
  private readonly token: string | null;
  private readonly fetchImpl: typeof fetch | undefined;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.token = options.token ?? null;
    this.fetchImpl = options.fetchImpl;
  }

  private buildUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  private buildHeaders(extra?: Record<string, string>, hasJsonBody = false): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...extra,
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (hasJsonBody) headers['Content-Type'] = 'application/json';
    return headers;
  }

  private async throwHttpError(response: Response, bodyText: string): Promise<never> {
    const serverMessage = extractServerMessage(bodyText);
    const fallback =
      DEFAULT_ERROR_MESSAGES[response.status] ??
      (response.status >= 500
        ? 'Linkwarden had a server error. Please try again.'
        : `Linkwarden returned an error (${response.status}).`);
    const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
    let message: string;
    if (response.status === 401) {
      const base = DEFAULT_ERROR_MESSAGES[401]!;
      const detail = serverMessage ? sanitizeMessage(serverMessage, this.token) : '';
      message = detail && detail !== base ? `${base} (${detail})` : base;
    } else {
      message = sanitizeMessage(serverMessage || fallback, this.token);
    }
    throw new ApiError(message, {
      kind: kindForStatus(response.status),
      status: response.status,
      retryAfterSeconds,
    });
  }

  private async performFetch(path: string, options: RequestOptions = {}): Promise<Response> {
    const method = options.method ?? 'GET';
    const isFormData =
      typeof FormData !== 'undefined' && options.body instanceof FormData;
    const hasJsonBody = options.body !== undefined && !isFormData;
    const headers = this.buildHeaders(options.headers, hasJsonBody);
    let body: BodyInit | undefined;
    if (isFormData) {
      body = options.body as FormData;
    } else if (hasJsonBody) {
      body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      const fetchFn = this.fetchImpl ?? globalThis.fetch;
      response = await fetchFn(this.buildUrl(path), {
        method,
        headers,
        body,
        signal: options.signal,
      });
    } catch (error) {
      // Preserve aborts so TanStack Query can cancel silently.
      if (
        error &&
        typeof error === 'object' &&
        'name' in error &&
        (error as { name?: unknown }).name === 'AbortError'
      ) {
        throw error;
      }
      throw new ApiError(
        'Could not reach your Linkwarden server. Check the server URL and your connection.',
        { kind: 'network', cause: error },
      );
    }

    if (!response.ok) {
      let text = '';
      try {
        text = await response.text();
      } catch {
        text = '';
      }
      await this.throwHttpError(response, text);
    }
    return response;
  }

  async requestJson<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.performFetch(path, options);
    if (response.status === 204) return undefined as T;
    let text: string;
    try {
      text = await response.text();
    } catch (error) {
      throw new ApiError('Could not read the response from Linkwarden.', {
        kind: 'network',
        cause: error,
      });
    }
    if (!text.trim()) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch (error) {
      throw new ApiError(
        'Linkwarden returned a response that was not valid JSON. Check that the server URL points to a Linkwarden instance.',
        { kind: 'invalid_response', cause: error },
      );
    }
  }

  async requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
    const response = await this.performFetch(path, {
      ...options,
      headers: { Accept: 'image/*,application/octet-stream', ...options.headers },
    });
    try {
      return await response.blob();
    } catch (error) {
      throw new ApiError('Could not read the image from Linkwarden.', {
        kind: 'network',
        cause: error,
      });
    }
  }
}
