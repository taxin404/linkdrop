import { describe, expect, it } from 'vitest';
import {
  formatDomain,
  isSaveableUrl,
  normalizeServerUrl,
  normalizeUrlForComparison,
} from '@/lib/validation/url';

describe('normalizeServerUrl', () => {
  it('adds https and strips trailing slashes', () => {
    expect(normalizeServerUrl('  bookmarks.example.com///  ')).toBe(
      'https://bookmarks.example.com',
    );
    expect(normalizeServerUrl('https://bookmarks.example.com/')).toBe(
      'https://bookmarks.example.com',
    );
  });

  it('preserves a subpath without a trailing slash', () => {
    expect(normalizeServerUrl('https://example.com/linkwarden/')).toBe(
      'https://example.com/linkwarden',
    );
  });

  it('allows HTTP for loopback servers', () => {
    expect(normalizeServerUrl('http://localhost:3000/')).toBe(
      'http://localhost:3000',
    );
    expect(normalizeServerUrl('http://127.0.0.1:3000')).toBe(
      'http://127.0.0.1:3000',
    );
    expect(normalizeServerUrl('http://[::1]:3000')).toBe('http://[::1]:3000');
  });

  it('rejects remote HTTP unless explicitly allowed', () => {
    expect(() => normalizeServerUrl('http://bookmarks.example.com')).toThrow(
      /HTTPS/i,
    );
    expect(
      normalizeServerUrl('http://192.168.1.20:3000', { allowHttp: true }),
    ).toBe('http://192.168.1.20:3000');
  });

  it('allows remote HTTP when allowHttp is set', () => {
    expect(
      normalizeServerUrl('http://bookmarks.lan:3000', { allowHttp: true }),
    ).toBe('http://bookmarks.lan:3000');
  });

  it('rejects non-http protocols, credentials, queries and hashes', () => {
    expect(() => normalizeServerUrl('ftp://example.com')).toThrow();
    expect(() => normalizeServerUrl('javascript:alert(1)')).toThrow();
    expect(() => normalizeServerUrl('https://user:pass@example.com')).toThrow();
    expect(() => normalizeServerUrl('https://example.com?x=1')).toThrow();
    expect(() => normalizeServerUrl('https://example.com#hash')).toThrow();
    expect(() => normalizeServerUrl('')).toThrow();
  });
});

describe('isSaveableUrl', () => {
  it('accepts http and https URLs', () => {
    expect(isSaveableUrl('https://example.com/page')).toBe(true);
    expect(isSaveableUrl('http://localhost:3000/')).toBe(true);
  });

  it('rejects browser-internal and unsafe URLs', () => {
    for (const url of [
      'chrome://extensions',
      'chrome-extension://abc/page.html',
      'about:blank',
      'edge://settings',
      'moz-extension://abc/page.html',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:text/html,hi',
      'not a url',
      '',
      null,
      undefined,
    ]) {
      expect(isSaveableUrl(url)).toBe(false);
    }
  });
});

describe('normalizeUrlForComparison', () => {
  it('ignores protocol, www prefix, trailing slash, hash, and host case', () => {
    expect(
      normalizeUrlForComparison('https://WWW.Example.com/Path/?a=1#top'),
    ).toBe(
      normalizeUrlForComparison('http://example.com/Path/?a=1'),
    );
  });

  it('keeps different paths and queries distinct', () => {
    expect(
      normalizeUrlForComparison('https://example.com/a'),
    ).not.toBe(normalizeUrlForComparison('https://example.com/b'));
    expect(
      normalizeUrlForComparison('https://example.com/a?x=1'),
    ).not.toBe(normalizeUrlForComparison('https://example.com/a?x=2'));
  });

  it('returns trimmed lowercased input for invalid URLs', () => {
    expect(normalizeUrlForComparison('  Not A URL ')).toBe('not a url');
  });
});

describe('formatDomain', () => {
  it('returns hostname without www', () => {
    expect(formatDomain('https://www.example.com/some/path')).toBe(
      'example.com',
    );
    expect(formatDomain('https://sub.example.com')).toBe('sub.example.com');
  });

  it('returns empty string for invalid or missing URLs', () => {
    expect(formatDomain('not a url')).toBe('');
    expect(formatDomain(null)).toBe('');
    expect(formatDomain(undefined)).toBe('');
  });
});

describe('originPermissionPattern', () => {
  it('strips ports so browser match patterns are valid', async () => {
    const { originPermissionPattern } = await import('@/lib/validation/url');
    expect(originPermissionPattern('http://127.0.0.1:41234')).toBe(
      'http://127.0.0.1/*',
    );
    expect(originPermissionPattern('https://bookmarks.example.com:8443')).toBe(
      'https://bookmarks.example.com/*',
    );
    expect(originPermissionPattern('https://example.com/subpath')).toBe(
      'https://example.com/*',
    );
  });
});
