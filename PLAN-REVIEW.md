# Linkdrop plan review — verified against Linkwarden v2.18.0

Checked `PLAN.md` against the local Linkwarden v2.18.0 source (`/root/ai/linkwarden`)
and the official `linkwarden/browser-extension` v1.5.4. Main findings below.

## Corrections / limits that affect PLAN.md

1. **Auth**: Linkwarden v2.18 uses Better Auth, not NextAuth. The official
   extension's `getCsrfTokenFetch` / `/api/v1/auth/callback/credentials` code is
   stale. Supported extension auth:
   - **API key (preferred)**: user creates an Access Token in Linkwarden
     (Settings → Access Tokens; `POST /api/v1/tokens`, body `{name, expires}`
     where expires enum: 0=7d, 1=1mo, 2=2mo, 3=3mo, 4=never). Use
     `Authorization: Bearer <token>`.
   - **Username/password exchange**: `POST /api/v1/session` body
     `{username, password, code?, sessionName?}` → `{response:{token}}`
     (long-lived app session, stored in `AccessToken.isSession`). Never keep the
     password; store only the returned token. `DELETE /api/v1/session` revokes
     app sessions only (not API keys). `/api/v1/session` is rate-limited.
2. **Links list**: `GET /api/v1/links` still exists but is marked deprecated;
   the current endpoint is `GET /api/v1/search`. Both are GET and require
   Bearer auth.
   - `GET /api/v1/search` query: `sort`, `cursor`, `collectionId`, `tagId`,
     `pinnedOnly`, `searchQueryString`. Response:
     `{data:{links, nextCursor}, statusCode, success, message}`.
   - `searchQueryString` supports operators (e.g. `url:`, `name:`,
     `description:`, `type:`, `collection:`, `tag:`, `pinned:`, `public:`,
     `before:`, `after:`) via Meilisearch; without Meilisearch it falls back to
     DB matching on name/url/description/tags.
   - Sort enum: 0 newest, 1 oldest, 2 name A-Z, 3 name Z-A, 4 custom
     (collection only), 5 best match.
   - `GET /api/v1/links` returns a plain array (no nextCursor field; paginate
     with cursor = last id), 50 per page default.
3. **Update link is full-object replace**: `PUT /api/v1/links/:id` validates
   `UpdateLinkSchema` requiring `id`, `name`, `url`, `description`,
   `collection:{id, ownerId}`, `tags:[{name, id?}]` (plus optional
   `pinnedBy:[{id}]`, icon/color fields). Send the complete link, not a patch.
   Moving collections requires owning both; non-owners cannot move links.
4. **Favourites = `pinnedBy`** (Linkwarden "pinned" links). Toggle by sending
   `pinnedBy: [{id: currentUserId}]` to remove/set or using the dedicated
   check at the top of `updateLinkById`; there is no `/favorites` endpoint.
5. **No read-later archive/unarchive state**. Linkwarden "archives" are
   preservation snapshots (screenshot/PDF/HTML/readability). `PUT
   /api/v1/links/:id/archive` resets those fields to null to trigger
   re-preservation by the worker; it is not a toggleable archived flag. Drop
   "Archive/unarchive" filters/actions from Linkdrop or relabel as
   "Re-preserve". "Archived bookmarks" list is not supported.
6. **Bulk operations**:
   - `PUT /api/v1/links` body `{links:[{id}], removePreviousTags:boolean,
     newData:{tags:[{name}], collectionId}}` → can bulk-move and bulk-set/replace
     tags only. No bulk pin/unpin; do individual full PUTs for favourites.
   - `DELETE /api/v1/links` body `{linkIds:[number]}` → bulk delete.
7. **Collections**: nested collections (`parentId`) and color/icon/weight/
   description are real server fields. `POST /api/v1/collections` accepts
   `{name, description?, color?, icon?, iconWeight?, parentId?}`. `PUT
   /api/v1/collections/:id` is full-replace and **requires** `{id, name,
   members: [...]}`; sending `members: []` wipes collection sharing. Fetch the
   collection first and resend its current members when renaming/editing.
   `GET /api/v1/collections` returns accessible collections with `parent`,
   `members`, and `_count.links`; includes member collections, not just owned.
   `DELETE /api/v1/collections/:id` cascades links/sub-collections.
8. **Tags**: `GET /api/v1/tags?sort=&cursor=&search=` returns
   `{data:{tags,nextCursor}, statusCode, success, message}` with `_count.links`;
   sort enum 0 newest, 1 oldest, 2 name A-Z, 3 name Z-A, 4 most links, 5 least.
   `PUT /api/v1/tags/:id` `{name}`; `DELETE /api/v1/tags/:id`; bulk delete
   `DELETE /api/v1/tags` `{tagIds:[...]}`; merge `POST /api/v1/tags/merge`
   `{newTagName, tagIds}`. `POST /api/v1/tags` creates tags via
   `{tags:[{label, ...archive flags}]}`. Assigning tags on a link happens via
   link POST/PUT `tags:[{name}]` with connect-or-create.
9. **Notes / selected text**: there is no standalone note API. Highlights are
   per-link annotations (`POST /api/v1/highlights` needs `linkId`, text,
   offsets, color...). Drop "Save selected text as a note" unless implemented
   as adding a link + highlight, and document that limitation.
10. **Save image**: supported through multipart upload `POST /api/v1/archives`
    (fields url/name/description/collectionId/collectionName/tags, file field
    with allowed image/pdf/text types). For an existing link, upload formats:
    `POST /api/v1/archives/:id?format=0` (png; 1 jpeg, 2 pdf, 4 monolith;
    readability cannot be uploaded). Official extension captures full-page
    screenshots and uploads as `screenshot.png` to format=0.
11. **Thumbnails/previews need authenticated fetch**: archive/preview URLs
    (`/api/v1/archives/:id?format=0&preview=true`, etc.) require a Bearer token
    for private collections. `popup` `<img src>` cannot attach Authorization
    headers; fetch the image via the background/API client as a Blob and render
    an object URL (and revoke on cleanup), or store small thumbnails in cache.
12. **Connection test & user info**: `GET /api/v1/config` is public (gives
    `INSTANCE_VERSION` and feature flags); `GET /api/v1/users/me` and `GET
    /api/v1/collections` require auth and work well as a "test connection" call.
    `GET /api/v1/links/:id` returns full link including tags/collection/pinnedBy.
13. **Version target**: target Linkwarden v2.18 (this server); official
    extension has version shims for older tags pagination (v2.14) — not needed
    unless supporting older servers is a goal. Keep API client tolerant of
    missing optional fields but don't spend Phase 2 on old NextAuth flows.
14. **Permissions/CSP**: extension API calls work from background/service worker
    with host permissions for the configured server; CSP `connect-src` must
    allow the server origin (`https:`; `http:` only for local dev). Store the
    token in `storage.local` (not sync), never log it, and don't fetch remote
    JS. Screenshot/context menu features need `tabs`, `activeTab`,
    `scripting`, `contextMenus`, `storage`, host permission.
15. **Bulk partial failures**: bulk PUT itself returns 400 "Some links failed
    to update" without per-id detail; client should send batches or individual
    calls where partial success matters.

## Suggested MVP order for Linkdrop

Phase 1/2: WXT + React + TS + Tailwind + auth + API client + settings + connection test.
Phase 3: Search/list library with grid/list, search query + filters, nested
collections, tags, favourites (pinned), full-object edit, delete.
Phase 4: Quick save (current tab + collection/tags + optional screenshot
upload), context menus (page/link/image/tabs), shortcuts, Open Linkwarden.
Phase 5: Bulk move/delete/tag operations, caching/optimistic updates,
pagination/infinite scroll, thumbnail blob fetching.
Phase 6: tests/builds/docs/security review.

## Open choices to settle before coding

- Project directory (suggest `/root/ai/linkdrop` or `/root/linkwarden/linkdrop`).
- Minimum supported Linkwarden version (suggest v2.18).
- Whether "Save selected text as note" is dropped (suggest yes, document).
- Whether "Save image" means save image URL as an image bookmark or download &
  upload image archive (upload is supported; downloading remote image may hit
  CORS/host permissions).
