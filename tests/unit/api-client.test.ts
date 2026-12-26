import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApiClient', () => {
  it('sends bearer auth and resolves JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 'tok_123' });

    const result = await client.requestJson('/api/v1/users/me');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://lw.example/api/v1/users/me');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok_123');
    expect(init.method).toBe('GET');
  });

  it('does not send Authorization when no token is set', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    const client = new ApiClient({ baseUrl: 'https://lw.example' });
    await client.requestJson('/api/v1/config');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('serializes JSON bodies and sets Content-Type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ response: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    await client.requestJson('/api/v1/links', { method: 'POST', body: { name: 'x' } });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe(JSON.stringify({ name: 'x' }));
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('does not force Content-Type for FormData', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ response: {} }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    const form = new FormData();
    form.append('file', new Blob(['x'], { type: 'image/png' }), 'screenshot.png');
    await client.requestJson('/api/v1/archives/1?format=0', { method: 'POST', body: form });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('maps HTTP errors to understandable ApiError kinds', async () => {
    const cases: Array<[number, string, string]> = [
      [401, 'You must be logged in.', 'unauthorized'],
      [403, 'Nope', 'forbidden'],
      [404, 'Missing', 'not_found'],
      [400, 'Bad field', 'validation'],
      [409, 'Link already exists', 'conflict'],
      [429, 'Slow down', 'rate_limited'],
      [500, 'Server exploded', 'server'],
    ];
    for (const [status, message, kind] of cases) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(jsonResponse({ response: message }, status)),
      );
      const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
      const error = (await client.requestJson('/x').catch((e) => e)) as ApiError;
      expect(error).toBeInstanceOf(ApiError);
      expect(error.kind).toBe(kind);
      expect(error.status).toBe(status);
    }
  });

  it('never exposes the token in error messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ response: 'Bad token tok_secret_123' }, 401),
      ),
    );
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 'tok_secret_123' });
    const error = (await client.requestJson('/x').catch((e) => e)) as ApiError;
    expect(error.message).not.toContain('tok_secret_123');
    expect(error.message).toContain('[redacted]');
  });

  it('wraps network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    const error = (await client.requestJson('/x').catch((e) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe('network');
    expect(error.message).toMatch(/could not reach/i);
  });

  it('handles invalid JSON responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>oops</html>', { status: 200 })),
    );
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    const error = (await client.requestJson('/x').catch((e) => e)) as ApiError;
    expect(error.kind).toBe('invalid_response');
  });

  it('preserves abort errors for cancelled requests', async () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortError));
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    const error = (await client.requestJson('/x').catch((e) => e)) as ApiError;
    expect(error).toBe(abortError);
  });

  it('requests blobs with auth and maps errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new TextEncoder().encode('img'), {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new ApiClient({ baseUrl: 'https://lw.example', token: 't' });
    const blob = await client.requestBlob('/api/v1/archives/1?format=1&preview=true');
    expect(blob.size).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('https://lw.example/api/v1/archives/1');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t');
  });
});
