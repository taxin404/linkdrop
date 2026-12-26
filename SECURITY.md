# Security Policy

## Reporting a vulnerability

Please report security issues privately to the project maintainers (for example
via a private GitHub security advisory on the repository) rather than opening a
public issue. Include reproduction steps and the affected version.

## Security model

Linkdrop is a browser extension that connects directly to a Linkwarden server
you configure. There is no Linkdrop backend and no third-party service.

### Credentials and storage

- Linkwarden access tokens or app-session tokens are stored in
  `browser.storage.local`, never `storage.sync`.
- Passwords are sent once to `POST /api/v1/session` when you choose password
  login and are never stored or logged. Only the returned long-lived token is
  kept.
- Disconnect deletes the local token and revokes app sessions via
  `DELETE /api/v1/session` when reachable. API keys stay valid until revoked in
  Linkwarden.
- **Limitation:** browser extension local storage is not a secure vault. Anyone
  with access to your browser profile/device can read it. Use a dedicated
  Linkwarden token with an expiry and revoke it if a device is compromised; keep
  your OS/browser profile protected.
- API error messages are sanitized to remove the token and `Bearer` values and
  are length-limited. Linkdrop does not log requests or credentials.

### Network and permissions

- No install-time host permissions are declared. Host access is requested as an
  optional permission for the configured server's origin at connect time.
- Remote servers must use HTTPS. HTTP is only allowed for loopback hosts or when
  the user explicitly enables HTTP for a trusted local server.
- The popup's CSP restricts scripts to bundled files (`script-src 'self'`, no
  `unsafe-eval`), blocks remote scripts, and allows connections/images only for
  self, data/blob, HTTP and HTTPS endpoints needed for arbitrary self-hosted
  servers. No remote JavaScript is loaded.
- No tokens or browsing data are sent anywhere except your configured Linkwarden
  server. Favicons are requested from the Linkwarden server's public favicon
  proxy endpoint, not from a third-party service in the extension.

### Untrusted content

- Bookmark titles, descriptions, tags, collection names and URLs are rendered
  as React text; no saved page HTML is rendered inside the popup and no
  `dangerouslySetInnerHTML`, `eval`, or `new Function` is used.
- Only `http(s)` page URLs are saveable; browser-internal and script/data URLs
  are rejected.
- Thumbnails are fetched with your Bearer token into Blobs and displayed via
  revocable object URLs, preventing unauthenticated image requests and avoiding
  leaking preview URLs.
- All API responses are parsed through Zod schemas; malformed responses raise a
  clear error instead of being trusted.
- Login and API requests are rate-limit/error aware; no secrets appear in user
  facing error text.

### Known constraints

- Linkwarden itself is the trust boundary for your bookmarks and preservation
  files. Secure your Linkwarden server and token accordingly.
- Browser tests use a temporary copy of the Chromium build with a localhost-only
  host permission added so Playwright can talk to the mock server; production
  builds do not include it and `npm run verify:builds` checks this.
- The extension does not implement offline write queuing; stale cached data is
  never written back over newer server state.
