# Contributing to Linkdrop

Thanks for helping improve Linkdrop! This project is a WXT + React + TypeScript
extension that talks only to Linkwarden's v2.18 REST API.

## Development setup

```bash
npm install
npm run dev:chromium
```

Prerequisites: Node.js 20+, npm, and for browser tests Playwright browsers
(`npx playwright install chromium`).

## Before opening a pull request

Run the full validation pipeline:

```bash
npm run validate      # typecheck, lint, unit tests, both builds, build verification
npm run test:e2e      # Playwright browser tests (builds Chromium first)
```

## Guidelines

- **Verify the API contract first.** Never invent endpoints or payload shapes;
  inspect the Linkwarden v2.18 source/schema before changing `src/lib/api/`.
  Keep all network calls inside `src/lib/api/` and validate responses with Zod.
- **Keep Linkwarden as the source of truth.** Do not add a second bookmark
  database, offline write queue, duplicate dashboard, or local-only fields that
  pretend to be synced server data.
- **Full-object updates.** `PUT /api/v1/links/:id` and
  `PUT /api/v1/collections/:id` replace the whole object. Fetch first where
  needed (especially collections, to preserve `members`).
- **Security:** never log tokens or passwords, never add remote scripts or
  `eval`, never use `dangerouslySetInnerHTML`, keep permissions minimal, and
  redact credentials from error messages.
- **Test-driven changes:** add a failing unit or browser test for behavior
  changes before implementing them. Prefer testing real logic over mocks; the
  API client tests inject a fake `fetch`.
- **UI:** use the existing design tokens/components (`src/components/ui`),
  Lucide icons, and Tailwind classes. Ensure both light and dark themes work
  and dialogs are reachable inside the 440×600 popup.
- **Cross-browser:** use the `browser` abstraction from `wxt/browser`, keep
  Firefox MV2 constraints in mind (`browser.browserAction` vs `browser.action`,
  optional permissions in MV2), and verify both production builds.
- **No dead buttons or fake data** in production code. Screenshots and tests may
  use the mock server fixtures in `e2e/`.

## Project map

- `src/entrypoints/` — WXT popup, options page and background event page.
- `src/lib/api/` — typed API client, auth, endpoints, Zod schemas, errors.
- `src/features/` — feature views/dialogs and settings context.
- `src/hooks/` — TanStack Query hooks and mutations.
- `src/components/` — shared UI and bookmark/collection/tag components.
- `tests/` — Vitest unit tests; `e2e/` — Playwright tests and mock server.

## Commit / PR checklist

- [ ] `npm run validate` passes
- [ ] `npm run test:e2e` passes
- [ ] New behavior is covered by tests
- [ ] No credentials, real server URLs, or test tokens in source/builds
- [ ] Docs (`README.md`, `docs/API-COMPATIBILITY.md`, `CHANGELOG.md`) updated if needed
