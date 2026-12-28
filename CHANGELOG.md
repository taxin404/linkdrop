# Changelog

## 1.0.0 — 2026-12-26

Initial release of Linkdrop, a browser popup bookmark manager for Linkwarden
v2.18+.

### Added

- WXT + React + TypeScript strict + Tailwind + Lucide + TanStack Query + Zod
  extension for Chromium (MV3) and Firefox (MV2 event page).
- Connection settings with API access token (preferred) or username/password
  session exchange, optional host-permission request per server origin,
  HTTPS enforcement with trusted-local HTTP option, connection test, reconnect,
  and disconnect/session revocation.
- Verified Linkwarden v2.18 API client covering search (`/api/v1/search`),
  full-object link updates, collection updates that preserve sharing members,
  tags, bulk endpoints, authenticated preview thumbnails, screenshot upload and
  re-preserve.
- Library in an 800px-wide popup with a 4-column grid at full card width, infinite scroll, grid/list layouts, server-side search with
  debounce and cancellation, collection/tag/favourites filters, sorting,
  persisted layout/theme/grid density/thumbnail preferences.
- Bookmark CRUD: quick save with active-tab title/URL and page description,
  optional screenshot, duplicate detection with open/edit/save-copy choices,
  full editor, favourite pin toggle, copy URL/title, open in new/current tab or
  Linkwarden, re-preserve, delete with confirmation and optimistic updates.
- Nested collection tree with create/edit/delete/leave, colors, icons,
  descriptions and counts; tag manager with create/rename/delete and tag
  filtering.
- Bulk selection with move, add/remove tags, add/remove favourites and delete
  with progress and partial-failure reporting.
- Background context menus (save page, link, image, all tabs, open Linkdrop),
  keyboard shortcuts (open, quick save, focus search), and badge feedback.
- Light/dark/system themes, settings view and options page, security notes,
  and cache clearing.
- Vitest unit suite, Playwright browser test suite with a mock Linkwarden v2.18
  server, build verification script, documentation, security policy and
  AGPL-3.0 license.
