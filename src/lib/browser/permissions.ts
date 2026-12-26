import { browser } from 'wxt/browser';
import { originPermissionPattern } from '@/lib/validation/url';

/**
 * Requests host permission for a Linkwarden server origin. Must be called from
 * a user gesture (for example, a button click) before any awaited work.
 */
export function requestOriginPermission(origin: string): Promise<boolean> {
  try {
    const permissions = browser.permissions;
    if (!permissions?.request) return Promise.resolve(true);
    return permissions
      .request({ origins: [originPermissionPattern(origin)] })
      .then((granted) => Boolean(granted))
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

export function hasOriginPermission(origin: string): Promise<boolean> {
  try {
    const permissions = browser.permissions;
    if (!permissions?.contains) return Promise.resolve(true);
    return permissions
      .contains({ origins: [originPermissionPattern(origin)] })
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}
