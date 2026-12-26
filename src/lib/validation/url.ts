const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export interface NormalizeServerUrlOptions {
  allowHttp?: boolean;
}

export function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    LOOPBACK_HOSTS.has(host) ||
    host.endsWith('.localhost') ||
    host.startsWith('127.')
  );
}

/**
 * Validates and normalizes a Linkwarden server URL.
 * - Adds https:// when no scheme was given.
 * - Rejects credentials, query strings, hashes and non-http(s) protocols.
 * - Allows http:// only for loopback hosts or when allowHttp is explicitly set.
 * - Strips trailing slashes while preserving an optional subpath.
 */
export function normalizeServerUrl(
  input: string,
  options: NormalizeServerUrlOptions = {},
): string {
  let raw = input.trim();
  if (!raw) throw new Error('Enter your Linkwarden server URL.');

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    raw = `https://${raw}`;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That does not look like a valid server URL.');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Only HTTPS servers are supported.');
  }

  if (url.username || url.password) {
    throw new Error('Do not put credentials in the server URL.');
  }

  if (url.search || url.hash) {
    throw new Error('The server URL must not contain a query string or hash.');
  }

  if (
    url.protocol === 'http:' &&
    !isLoopbackHost(url.hostname) &&
    !options.allowHttp
  ) {
    throw new Error(
      'Use HTTPS for remote servers. For a trusted local server you can enable HTTP in connection settings.',
    );
  }

  const pathname = url.pathname.replace(/\/+$/, '');
  return `${url.protocol}//${url.host}${pathname}`;
}

/** Only ordinary web pages can be saved to Linkwarden. */
export function isSaveableUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Loose comparison key for duplicate detection. Mirrors Linkwarden's tolerance
 * for www prefixes and trailing slashes, and ignores protocol and fragments.
 */
export function normalizeUrlForComparison(
  url: string | null | undefined,
): string {
  if (!url) return '';
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const port = parsed.port ? `:${parsed.port}` : '';
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${host}${port}${path}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

export function formatDomain(url: string | null | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function getServerOrigin(serverUrl: string): string {
  return new URL(serverUrl).origin;
}

/**
 * Browser host permission match patterns do not accept a port; matching the
 * hostname covers every port on that host.
 */
export function originPermissionPattern(origin: string): string {
  try {
    const parsed = new URL(origin);
    return `${parsed.protocol}//${parsed.hostname}/*`;
  } catch {
    return `${origin}/*`;
  }
}
