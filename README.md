# Linkdrop

Linkdrop is a polished, open-source browser extension that turns your self-hosted [Linkwarden](https://linkwarden.app/) server into a fast bookmark manager right inside your browser popup. Think Raindrop.io-style browsing and quick saving — with **Linkwarden as the backend and source of truth**.

Linkdrop does not create a second bookmark database and does not duplicate Linkwarden's full-page web app. Your library lives on your server; the **Open Linkwarden** button opens it in a new tab for the full-page experience.

![Linkdrop library in light mode](docs/screenshots/library-light.png)

![Linkdrop library in dark mode](docs/screenshots/library-dark.png)

![Nested collections](docs/screenshots/collections-light.png)

> Screenshots use the test fixtures from the browser test suite, not real personal bookmarks.

## Features

- **Complete library in the popup**: 800px-wide popup with a 4-column card grid and list view, lazy-loaded authenticated thumbnails, favicons, titles, domains, descriptions, collection, tags, favourite state and save dates.
- **Search, filters and sorting**: debounced server-side search via `GET /api/v1/search`, collection/tag filters, favourites-only filter, and newest/oldest/title/best-match sorting.
- **Nested collections**: collapsible tree, create/edit/delete, subcollections, colors, descriptions and icons, link counts, shared-collection indicators, and sharing-preserving edits.
- **Tags**: browse, create, rename, delete, filter by tag, and searchable tag selector with create-on-type.
- **Bookmark management**: quick save, duplicate detection with open/edit/save-copy choices, full edit (title, URL, description, collection, tags, favourite), delete with confirmation, copy URL/title, open in new/current tab, open in Linkwarden, and **Re-preserve page**.
- **Quick save**: reads the active tab, fills title/URL, reads the page description, lets you pick collection/tags, optionally captures the visible tab as a screenshot, and saves everything to Linkwarden.
- **Bulk actions**: selection mode, bulk move, add/remove tags, add/remove favourites and delete — with progress and partial-failure reporting.
- **Browser integration**: right-click menus to save the page, a link, an image, or all tabs in the window; toolbar actions and keyboard shortcuts; context-menu badge feedback.
- **Settings**: access-token or username/password-session connection, connection test, reconnect/disconnect, default collection/tags, duplicate checking, instant vs. form save, theme (light/dark/system), layout, grid density, thumbnail visibility, metadata extraction, delete confirmation and cache clearing.
- **Caching & performance**: TanStack Query caching, optimistic favourite/update/delete updates with rollback, infinite scroll with a Load More fallback, debounced search, request cancellation, lazy thumbnails with object-URL cleanup.
- **Cross-browser**: Manifest V3 Chromium build (Chrome, Edge, Brave, Chromium) and Firefox build (MV2 event page) from one WXT codebase.

## Requirements

- A self-hosted **Linkwarden v2.18 or newer** server (HTTPS recommended; HTTP only for local/trusted servers).
- **Chrome / Edge / Brave / Chromium 116+** or **Firefox 121+**.
- Node.js 20+ and npm for development.

## Installation

Production builds are generated in:

| Browser | Unpacked build | Zip command output |
| --- | --- | --- |
| Chrome / Edge / Brave / Chromium | `.output/chrome-mv3/` | `.output/linkdrop-1.0.0-chrome.zip` |
| Firefox | `.output/firefox-mv2/` | `.output/linkdrop-1.0.0-firefox.zip` (+ sources zip) |

Build them with:

```bash
npm install
npm run build          # builds both browsers
# or individually
npm run build:chromium
npm run build:firefox
npm run zip:chromium
npm run zip:firefox
```

### Load in Chrome / Edge / Brave

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `.output/chrome-mv3` folder.
4. Pin Linkdrop to the toolbar and click its icon.

### Load in Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `.output/firefox-mv2/manifest.json` (or the Firefox zip).
4. Temporary add-ons are removed when Firefox restarts. For a permanent install, the extension must be signed/distributed (for example through Firefox Add-ons) or loaded in a developer/unbranded build.

## Connecting to your Linkwarden server

1. Click the Linkdrop toolbar icon.
2. Enter your server URL, e.g. `https://linkwarden.example.com`. Trailing slashes are normalized automatically; subpaths are preserved. Custom self-hosted domains are supported.
3. Choose an authentication method:
   - **Access token (recommended)**: in Linkwarden open **Settings → Access Tokens**, create a token (or use `POST /api/v1/tokens`), and paste it into Linkdrop.
   - **Username & password**: Linkdrop calls `POST /api/v1/session` once to obtain a long-lived app session token. Your password is never stored. Two-factor codes are supported in the optional field.
4. Click **Connect to Linkwarden**. Linkdrop requests host permission for that server origin, verifies the connection with `GET /api/v1/config` and `GET /api/v1/users/me`, and opens your library.

The server URL and token are **never hardcoded** and are sent only to the server you configure. You can change the connection later in **Settings → Account** with **Test connection**, **Reconnect** or **Disconnect**.

### Authentication details

- API tokens use `Authorization: Bearer <token>` and are created/managed in Linkwarden.
- Password login exchanges credentials for a long-lived app-session token (`AccessToken.isSession`); only the returned token is stored. `POST /api/v1/session` is rate-limited by Linkwarden.
- **Disconnect** deletes the locally stored token and calls `DELETE /api/v1/session` for app sessions. API keys remain valid on the server until revoked in Linkwarden.
- **Test connection** re-checks the server and refreshes your account/version info.
- HTTPS is required for remote servers. HTTP is accepted for loopback hosts (`localhost`, `127.0.0.1`) or when you explicitly enable **Allow HTTP for a trusted local server**.

## Browser permissions

Linkdrop requests only what each feature needs. No host permission is granted at install time; Linkwarden server access is requested per origin when you connect.

| Permission | Why it is used |
| --- | --- |
| `storage` | Store connection token/settings and UI preferences in `storage.local`. |
| `tabs` | Read the active tab's URL/title for quick saving and list tabs for **Save all tabs in this window**. |
| `activeTab` | Temporary access to the current page after a toolbar/shortcut/context-menu gesture, used for metadata and screenshot capture. |
| `scripting` | Read the page `<meta name="description">` when quick saving. Fails softly on restricted pages. |
| `contextMenus` | Right-click items: Save this page, Save this link, Save this image, Save all tabs in this window, Open Linkdrop. |
| Optional host permission (`https://*/*`, `http://*/*` declared as optional) | Requested for **only the origin of your Linkwarden server** at connect time; needed for API calls and authenticated thumbnail fetches. |

“Save selected text as a note” is deliberately omitted: Linkwarden v2.18 has no standalone note API.

## Security considerations

- **No plaintext passwords** are stored or logged. Password auth is exchanged once for an app-session token.
- **No hardcoded tokens or server URLs**, no third-party credential collection, and no remote JavaScript.
- Tokens are stored in `browser.storage.local` (not `storage.sync`) and only sent to your configured server. Anyone with access to your browser profile can read extension storage — keep your device/profile secure.
- Tokens are redacted from API error messages; Linkdrop does not log tokens or requests.
- **No unsafe HTML**: saved page HTML is never rendered in the popup; descriptions are rendered as React text. Thumbnails are fetched as blobs with your auth header and shown via revocable object URLs.
- **Restrictive CSP**: `script-src 'self'`, `object-src 'self'`, no `unsafe-eval`; `connect-src` allows HTTPS/HTTP because self-hosted servers can be any domain; `img-src` allows self/data/blob/HTTPS/HTTP. Only bundled assets are loaded.
- URL validation rejects `javascript:`, `data:`, `file:`, `chrome://`, `about:` and other browser-internal URLs for saving; server URLs reject credentials, query strings and hashes.
- All API communication goes through `src/lib/api/` with Zod validation for important responses; UI components never call `fetch` directly.
- Optional host permissions are requested from the Connect button gesture for the configured server origin only.

See [SECURITY.md](SECURITY.md) for reporting and the full security model.

## Development

```bash
npm install
npm run dev:chromium   # WXT dev mode with Chromium
npm run dev:firefox    # WXT dev mode with Firefox
npm run dev            # default WXT dev server (Chromium)
```

### Working commands

| Command | Description |
| --- | --- |
| `npm run dev:chromium` | Development mode for Chromium |
| `npm run dev:firefox` | Development mode for Firefox |
| `npm run build:chromium` | Production Chromium build → `.output/chrome-mv3` |
| `npm run build:firefox` | Production Firefox build → `.output/firefox-mv2` |
| `npm run build` | Both production builds |
| `npm run zip:chromium` / `zip:firefox` | Production zip packages |
| `npm run typecheck` | TypeScript strict type checking |
| `npm run lint` | ESLint (zero warnings allowed) |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Build Chromium + Playwright browser tests with a mock Linkwarden v2.18 API |
| `npm run verify:builds` | Validate both production build manifests, icons, CSP, permissions and no leaked test/instance strings |
| `npm run validate` | Typecheck + lint + unit tests + both builds + build verification |
| `npm run screenshots` | Re-capture documentation screenshots using the mock API |

### Testing

- **Unit tests (Vitest)**: server URL validation and permission patterns, API client error mapping/token redaction/response validation, every API endpoint payload (including full-object link/collection PUTs and sharing preservation), auth exchange and connection test, storage/preferences migration and pending intents, collection tree/cycles, form validation, optimistic cache helpers, bulk partial-failure helpers, context-menu definitions and save tasks.
- **Browser tests (Playwright)**: load the built Chromium extension in a real headless Chromium profile against a mock Linkwarden v2.18 server. Covers token connection, library loading, authenticated thumbnails, server search, filters, sort, layout/theme persistence, nested collection CRUD, shared-collection member preservation, tag CRUD, quick save with page metadata, duplicate detection with edit-existing, bookmark edit/favourite/delete, bulk tag/move/favourite/delete, 401 handling, password-session reconnect and disconnect. The test fixture only adds a temporary `host_permissions` entry for the local mock server when copying the build; production builds declare no install-time host permissions.
- **Real server compatibility**: the API contract was inspected against Linkwarden v2.18 source and checked against the public `GET /api/v1/config` endpoint of the test instance (`INSTANCE_VERSION: "v2.18.0"`); unauthorized responses match the client's error handling. Authenticated flows require your own token/credentials and are not embedded in the repository.

```bash
npm run validate
npm run test:e2e
```

## API compatibility (Linkwarden v2.18)

Linkdrop targets **Linkwarden v2.18+** (Better Auth token/session model, `/api/v1/search`). Summary of verified endpoints used — see [docs/API-COMPATIBILITY.md](docs/API-COMPATIBILITY.md) for payload details and limitations:

| Area | Endpoints |
| --- | --- |
| Server & auth | `GET /api/v1/config`, `GET /api/v1/users/me`, `POST /api/v1/session`, `DELETE /api/v1/session` |
| Bookmarks | `GET /api/v1/search` (sort/cursor/collectionId/tagId/pinnedOnly/searchQueryString), `POST /api/v1/links`, `GET/PUT/DELETE /api/v1/links/:id`, `PUT /api/v1/links` (bulk), `DELETE /api/v1/links` (bulk), `PUT /api/v1/links/:id/archive` (re-preserve) |
| Collections | `GET/POST /api/v1/collections`, `GET/PUT/DELETE /api/v1/collections/:id` |
| Tags | `GET/POST /api/v1/tags`, `PUT/DELETE /api/v1/tags/:id` |
| Archives | `POST /api/v1/archives/:id?format=0` (screenshot upload), `GET /api/v1/archives/:id?format=1&preview=true` (authenticated thumbnail blob) |
| Favicons | `GET /api/v1/getFavicon?url=<origin>` (public server endpoint) |

Important corrections from the v2.18 plan review are implemented:

- Favourites are **`pinnedBy`** (Linkwarden “pinned” bookmarks); there is no favourites endpoint.
- Link and collection updates send **complete objects**. Collection updates fetch the collection first and resend its current `members` so sharing is never wiped.
- There is no archive/unarchive flag. “Archives” in Linkwarden are preservation snapshots; Linkdrop exposes **Re-preserve page** instead.
- Thumbnails are fetched with your Bearer token and rendered from object URLs, not unauthenticated `<img src>` requests.
- Bulk favourites/tag removal use controlled individual full PUTs with per-item partial-failure reporting; bulk move/tag add use Linkwarden's bulk PUT and clearly report its all-or-nothing error.

## Project structure

```text
src/
  entrypoints/        WXT entrypoints: popup, options, background
  components/         Reusable UI, bookmarks, collections, tags, dialogs
  features/           library, quick-save, collections, tags, bulk-actions,
                      authentication, settings
  hooks/              TanStack Query data hooks + mutations
  lib/
    api/              All Linkwarden API calls, Zod schemas, typed errors
    browser/          Tabs, messaging, permissions helpers
    storage/          Typed storage.local wrappers
    validation/       URL + form validation
    utils/            Tree, link, optimistic, bulk helpers
    background/       Context menu definitions + save tasks
  types/              Domain and settings types
  styles/             Tailwind globals + design tokens
scripts/              Build verification
e2e/                  Playwright browser tests, mock Linkwarden server, screenshots
tests/                Vitest unit tests and setup
docs/                 API compatibility doc + screenshots
```

## Known limitations

- **Linkwarden v2.18+ only.** Older NextAuth-based servers and old tag pagination are not supported.
- **No archive/unarchive state** exists in Linkwarden; Linkdrop offers “Re-preserve page” to reset preservation snapshots and let the server worker capture a fresh copy.
- **No standalone notes API**, so selected text is not saved as a note.
- **Save image (context menu)** saves the image URL as a Linkwarden bookmark; Linkwarden fetches and preserves it server-side. Linkdrop does not download arbitrary cross-origin image bytes directly.
- **Shared collections / permissions**: Linkwarden only allows moving links between collections you own; shared bookmarks in a bulk move may fail and are reported. Non-owners cannot rename/delete shared tags, so those actions are disabled. Subcollection creation in Linkdrop is limited to collections you own.
- **Bulk API partial failures**: Linkwarden's bulk PUT returns a single `400 Some links failed to update` with no per-id detail; Linkdrop surfaces the error and refreshes. Operations needing precise partial results (bulk remove tag/favourites) are done with controlled individual full PUTs and a `succeeded X of Y, Z failed` summary.
- **No offline write queue.** Cached responses/thumbnails live in memory while the popup is open; Linkwarden remains the source of truth and offline edits are not queued.
- **Search** runs on your Linkwarden server. Operator syntax (`url:`, `name:`, `tag:`, etc.) works when Meilisearch is enabled; without Meilisearch Linkwarden falls back to database matching on name/URL/description/tags. Linkdrop never claims client-side partial search covers the whole server library.
- **File-only bookmarks** (uploaded PDFs/images with no URL) open in the Linkwarden web UI, since the extension does not have a full-page file viewer.
- **Firefox build** is an MV2 event page (`background.persistent: false`) for compatibility. Firefox may show its standard data-collection warning when loading/signing new extensions; review the permission list above before distribution.

## Troubleshooting

- **“Could not reach your Linkwarden server”** — check the URL and connection. For remote servers use HTTPS. If you denied the host-permission prompt, click **Reconnect** in Settings and allow access. Local HTTP servers need **Allow HTTP for a trusted local server**.
- **“Your Linkwarden session is invalid or expired”** — your token was revoked/expired. Open Settings → **Reconnect** and enter a new access token or sign in again. Cached bookmarks remain visible with an error banner until then.
- **Blank thumbnails** — Linkwarden may not have preserved a preview yet, or the preview is marked unavailable. Thumbnails load lazily and require your auth token; refresh after the Linkwarden worker finishes preserving the page.
- **Screenshot not attached** — Linkwarden limits screenshot size/types and the browser may block capture on restricted pages. The bookmark still saves and you get a warning toast.
- **Duplicate warning** — Linkdrop checks for an existing bookmark with a normalized URL and offers **Open existing**, **Edit existing**, or **Save a copy anyway**. Linkwarden's own `preventDuplicateLinks` setting can also return `409 Link already exists`; Linkdrop reports it.
- **“This page can’t be saved”** — browser-internal pages (`chrome://`, `about:`, extension pages, local files) cannot be bookmarked. Open a normal `http(s)` page.
- **Firefox add-on disappears after restart** — temporary add-ons are intentionally removed on restart; use a signed build or a developer/unbranded Firefox for persistent installation.
- **Keyboard shortcuts do nothing** — change or assign them in `chrome://extensions/shortcuts` (Chromium) or `about:addons` → gear → Manage Extension Shortcuts (Firefox). Defaults: `Ctrl+Shift+L` open Linkdrop, `Alt+Shift+S` quick save current page, `Alt+Shift+F` focus search.
- **A proxy or custom subpath** — enter the full base URL including subpath, e.g. `https://example.com/linkwarden`. Query strings, hashes and embedded credentials are rejected.

## License

[AGPL-3.0-or-later](LICENSE). Linkdrop is an independent project and is not affiliated with or endorsed by Linkwarden. Dependency licenses (MIT/ISC/Apache-2.0/BSD) are compatible with AGPL-3.0.
