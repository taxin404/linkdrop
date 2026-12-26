# Linkwarden v2.18 API compatibility

Verified by inspecting the Linkwarden v2.18 source (`apps/web/pages/api/v1`,
`apps/web/lib/api/controllers`, `packages/lib/schemaValidation.ts`) and the
public `GET /api/v1/config` endpoint of the test instance
(`INSTANCE_VERSION: "v2.18.0"`).

## Authentication

- `POST /api/v1/tokens` `{ name, expires }` creates an API key; Linkdrop does
  not call this endpoint (users create tokens in Linkwarden), but accepts the
  resulting token with `Authorization: Bearer <token>`.
- `POST /api/v1/session` `{ username, password, code?, sessionName? }` →
  `{ response: { token } }`. Linkdrop stores only the returned app-session
  token; the password is never persisted. Rate-limited by Linkwarden.
- `DELETE /api/v1/session` revokes app sessions only (not API keys).
- `GET /api/v1/config` is public and returns `{ response: { INSTANCE_VERSION, ... } }`.
- `GET /api/v1/users/me` returns `{ response: User }` with sensitive fields
  stripped by Linkwarden.

## Bookmarks

| Operation | Request | Notes |
| --- | --- | --- |
| List/search | `GET /api/v1/search?sort=&cursor=&collectionId=&tagId=&pinnedOnly=&searchQueryString=` | Response `{ data: { links, nextCursor }, success, message }`. Meilisearch empty results can be `{ data: [], success, message }` — handled. Sort: 0 newest, 1 oldest, 2 A-Z, 3 Z-A, 4 custom, 5 best match. |
| Create | `POST /api/v1/links` `{ url, name?, description?, collection?: { id } \| { name }, tags?: [{ name }] }` | Returns `{ response: Link }`. Omitting collection uses/creates top-level `Unorganized`. Duplicate prevention may return 409. |
| Read | `GET /api/v1/links/:id` | Returns full link with `tags`, `collection`, `pinnedBy` (current user only). |
| Update | `PUT /api/v1/links/:id` | **Full replace** validated by `UpdateLinkSchema`: requires `id`, `name`, `url`, `description`, `collection: { id, ownerId }`, `tags: [{ name }]`; optional `pinnedBy`, `icon`, `iconWeight`, `color`. Linkdrop fetches fresh data first. Sending `pinnedBy: [{ id }]` triggers Linkwarden's pin-only early return for collection members, so full edits omit `pinnedBy` and pin changes are sent separately. |
| Delete | `DELETE /api/v1/links/:id` | Returns deleted link. |
| Bulk update | `PUT /api/v1/links` `{ links: [{ id }], removePreviousTags, newData: { tags: [{ name }], collectionId? } }` | Can bulk-move and bulk-set/append tags. Returns a single 400 if any item fails. |
| Bulk delete | `DELETE /api/v1/links` `{ linkIds: [number] }` | Returns `{ response: { count } }`. |
| Re-preserve | `PUT /api/v1/links/:id/archive` | Resets preservation fields and files so the worker re-captures; not an archive flag. |
| Reorder (not exposed in UI) | `PUT /api/v1/links/:id/order` `{ beforeId? }` | Supported by server; Linkdrop uses server sort orders. |

Favourites are Linkwarden "pinned" links: `pinnedBy` contains the current user
when pinned. There is no `/favorites` endpoint.

## Collections

- `GET /api/v1/collections` → `{ response: Collection[] }`, including owned and
  member collections with `parent`, `members`, `_count.links`.
- `GET /api/v1/collections/:id` → `{ response: Collection | null }`.
- `POST /api/v1/collections` `{ name, description?, color?, icon?, iconWeight?, parentId? }`.
- `PUT /api/v1/collections/:id` is a **full replace**; requires
  `{ id, name, members: [{ userId, canCreate, canUpdate, canDelete }] }`.
  Linkdrop fetches the collection first and resends current members so sharing
  is preserved. `parentId: "root"` moves a collection to top level.
- `DELETE /api/v1/collections/:id` deletes owned collections (cascading
  subcollections/links) or leaves shared collections for members.

## Tags

- `GET /api/v1/tags?sort=&cursor=&search=` → `{ data: { tags, nextCursor }, success, message }`.
  Sort: 0 newest, 1 oldest, 2 A-Z, 3 Z-A, 4 most links, 5 least links.
- `POST /api/v1/tags` `{ tags: [{ label }] }` upserts tags.
- `PUT /api/v1/tags/:id` `{ name }` (owner only).
- `DELETE /api/v1/tags/:id` (owner only).
- Tag assignment on links happens through link create/update `tags: [{ name }]`
  with connect-or-create.

## Archives / thumbnails

- `GET /api/v1/archives/:id?format=1&preview=true&updatedAt=...` requires
  Bearer auth for private collections. Linkdrop fetches this as a Blob with the
  Authorization header and renders a revocable object URL.
- `POST /api/v1/archives/:id?format=0` multipart field `file` (`screenshot.png`)
  uploads a visible-tab capture for an existing bookmark.
- `POST /api/v1/archives` creates a bookmark from an uploaded file; Linkdrop
  does not use this route directly. Saving an image from the context menu saves
  its URL via `POST /api/v1/links` and lets Linkwarden preserve it.
- Formats: 0 png, 1 jpeg, 2 pdf, 3 readability (cannot be uploaded), 4 monolith.

## Deliberately unsupported / omitted

- **Archive/unarchive filter or toggle**: no such Linkwarden state.
- **Save selected text as a note**: no standalone notes API. Highlights are
  per-link annotations (`POST /api/v1/highlights` requires a target link, text,
  offsets and color) and are not implemented in Linkdrop's UI.
- **Public/RSS/team sharing management UI**: Linkwarden supports these, but
  Linkdrop keeps sharing permissions intact rather than editing them.
- **Dashboard endpoint** (`GET /api/v1/dashboard`): implemented in the API layer
  but the popup library uses `/api/v1/search` directly.
- **Older Linkwarden versions**: NextAuth/CSRF auth shims and old tags
  pagination are not included.
