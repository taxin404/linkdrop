import { describe, expect, it } from 'vitest';
import {
  filterSavableTabs,
  dataUrlToBlob,
  tabToPrefill,
} from '@/lib/browser/tabs';
import {
  bookmarkFormSchema,
  collectionFormSchema,
  quickSaveFormSchema,
  tagFormSchema,
} from '@/lib/validation/forms';

describe('tab helpers', () => {
  it('filters out browser-internal and non-web tabs', () => {
    const tabs = [
      { id: 1, url: 'https://example.com', title: 'Example' },
      { id: 2, url: 'chrome://extensions', title: 'Extensions' },
      { id: 3, url: 'about:blank', title: 'New tab' },
      { id: 4, url: 'http://localhost:3000/docs', title: 'Docs' },
      { id: 5, url: 'file:///tmp/a.html', title: 'File' },
      { id: 6, url: undefined, title: 'Blank' },
    ];
    expect(filterSavableTabs(tabs).map((t) => t.id)).toEqual([1, 4]);
  });

  it('builds quick-save prefill from the active tab and defaults', () => {
    const prefill = tabToPrefill(
      { url: 'https://example.com/post', title: 'A post' },
      { description: 'Meta description', defaultCollectionId: 3, defaultTags: ['read', 'news'] },
    );
    expect(prefill).toEqual({
      url: 'https://example.com/post',
      title: 'A post',
      description: 'Meta description',
      collectionId: 3,
      tags: ['read', 'news'],
    });
  });

  it('falls back to hostname when title is empty', () => {
    expect(
      tabToPrefill({ url: 'https://www.example.com/a', title: '' }, {}).title,
    ).toBe('example.com');
  });

  it('converts png data URLs to blobs', async () => {
    const dataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const blob = dataUrlToBlob(dataUrl);
    expect(blob.type).toBe('image/png');
    expect(blob.size).toBeGreaterThan(0);
  });
});

describe('form validation', () => {
  it('validates quick save input and rejects restricted URLs', () => {
    const ok = quickSaveFormSchema.safeParse({
      url: 'https://example.com',
      title: 'Example',
      description: '',
      collectionId: null,
      tags: ['design', 'design', ' ui '],
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.tags).toEqual(['design', 'ui']);

    expect(
      quickSaveFormSchema.safeParse({
        url: 'chrome://extensions',
        title: 'x',
      }).success,
    ).toBe(false);
  });

  it('requires title and validates optional URL in bookmark editor', () => {
    expect(
      bookmarkFormSchema.safeParse({
        title: 'Example',
        url: 'https://example.com',
        description: 'Hi',
        collectionId: 1,
        tags: ['a'],
      }).success,
    ).toBe(true);

    expect(
      bookmarkFormSchema.safeParse({
        title: '',
        url: 'https://example.com',
      }).success,
    ).toBe(false);

    expect(
      bookmarkFormSchema.safeParse({
        title: 'X',
        url: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      bookmarkFormSchema.safeParse({
        title: 'Uploaded PDF',
        url: '',
      }).success,
    ).toBe(true);
  });

  it('rejects tags longer than 50 characters', () => {
    expect(
      quickSaveFormSchema.safeParse({
        url: 'https://example.com',
        title: 'X',
        tags: ['a'.repeat(51)],
      }).success,
    ).toBe(false);
  });

  it('validates collection and tag forms', () => {
    expect(
      collectionFormSchema.safeParse({ name: ' Work ', color: '#6366f1' }).success,
    ).toBe(true);
    expect(collectionFormSchema.safeParse({ name: '  ' }).success).toBe(false);
    expect(
      collectionFormSchema.safeParse({ name: 'Work', color: 'red' }).success,
    ).toBe(false);
    expect(tagFormSchema.safeParse({ name: ' design ' }).success).toBe(true);
    expect(tagFormSchema.safeParse({ name: 'x'.repeat(51) }).success).toBe(false);
  });
});
