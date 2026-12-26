Linkdrop — Complete Project Implementation Specification

Project Overview

Build Linkdrop, a modern, feature-rich, open-source browser extension powered by Linkwarden.

Linkdrop aims to deliver a full Raindrop.io-like bookmark management experience directly inside the browser.

It must be a standalone extension that connects to an existing, self-hosted Linkwarden installation.

Core philosophy:

- Linkwarden is the backend and source of truth.
- Linkdrop is the primary browser-based bookmark management interface.
- The browser popup is the main experience.
- The existing Linkwarden website provides the full-page experience.
- Do not create a second bookmark database.
- Do not build a duplicate web dashboard.

The result should feel like a polished, independent bookmark manager, not a basic URL-saving extension.

---

1. Technology Stack

Use the following technologies:

Component| Technology
Extension framework| WXT
UI framework| React
Programming language| TypeScript
Styling| Tailwind CSS
Icons| Lucide
UI components| Custom components inspired by shadcn/ui
API state management| TanStack Query
Form validation| Zod
Local preferences| Browser Storage API
API communication| Linkwarden REST API
Unit testing| Vitest
Browser testing| Playwright

Requirements:

- TypeScript strict mode.
- Maintainable component architecture.
- Reusable UI components.
- Stable and compatible dependencies.
- No unnecessary libraries.
- No paid services required for core functionality.

Use WXT to manage Chromium and Firefox builds.

---

2. Browser Compatibility

Support:

- Google Chrome.
- Microsoft Edge.
- Brave.
- Chromium-based browsers.
- Mozilla Firefox.

Use Manifest V3 for Chromium browsers and appropriate browser-specific configuration for Firefox.

Provide separate production builds for Chromium and Firefox.

Do not assume every browser API behaves identically.

Use WXT's browser abstraction wherever appropriate.

---

3. Core User Experience

Follow the interaction model of Raindrop.io.

There are two primary ways to use Linkdrop:

A. Browser Popup — Primary Interface

When the user clicks the browser toolbar icon, open the Linkdrop popup.

The popup is the main bookmark management interface.

Users must be able to manage their bookmark library without opening the Linkwarden website for ordinary operations.

The popup should contain:

- Complete bookmark library.
- Search.
- Collections.
- Nested collections.
- Tags.
- Favourites.
- Bookmark editing.
- Bookmark deletion.
- Quick save.
- Bulk operations.
- Settings access.

B. Open Linkwarden — Full-Page Experience

Provide a prominent "Open Linkwarden" button inside the popup.

When clicked, open the user's configured Linkwarden server in a new browser tab.

For example:

If the configured server is:

https://bookmarks.example.com

Open that URL.

Do not create another full-page bookmark dashboard.

Do not recreate Linkwarden's existing web application.

The existing Linkwarden website is the full-page experience.

---

4. Modern UI/UX Design

Create a premium, modern, minimal interface.

Design references:

- Raindrop.io.
- Linear.
- Raycast.
- Arc Browser.
- Modern productivity applications.

Do not directly copy proprietary branding, logos or assets.

Visual direction

Use:

- Clean typography.
- Carefully balanced spacing.
- Subtle borders.
- Soft shadows.
- Rounded corners.
- Modern iconography.
- Smooth micro-interactions.
- Beautiful bookmark thumbnails.
- Consistent visual hierarchy.
- High-quality empty states.
- Carefully designed loading states.

Avoid:

- Excessive gradients.
- Excessive glassmorphism.
- Overly colorful interfaces.
- Unnecessary animations.
- Cluttered layouts.
- Oversized UI elements.

Themes

Support:

1. Light mode.
2. Dark mode.
3. System default.

Allow users to select their preferred theme.

Persist the selected theme locally.

Popup dimensions

Design the popup around:

- Width: approximately 400–460 CSS pixels.
- Sensible maximum height.
- Internal scrolling.
- Sticky header.
- Sticky search.
- Responsive bookmark cards.
- Compact navigation.
- Properly sized dialogs.

The interface must feel like a small application, not a basic popup form.

---

5. Popup Navigation

Create a clean navigation system.

Recommended primary navigation:

1. Library.
2. Collections.
3. Favourites.
4. Settings.

Keep search and quick-save actions easily accessible.

Include a persistent "Open Linkwarden" action.

The user should be able to navigate the entire bookmark library without repeatedly returning to the home screen.

Remember:

- Last selected collection.
- Last selected layout.
- Last search/filter preferences where appropriate.
- Theme preference.

Persist these preferences using browser storage.

---

6. Library Management

This is one of the most important features.

The Library must provide access to the user's actual Linkwarden bookmarks.

Include:

- All bookmarks.
- Recently added.
- Favourites.
- Archived bookmarks, if supported.
- Collection-specific bookmarks.
- Tag-filtered bookmarks.

Each bookmark should display:

- Website favicon.
- Page thumbnail when available.
- Title.
- Domain.
- Description.
- Collection.
- Tags.
- Favourite indicator.
- Save date.

Provide an overflow menu for bookmark actions.

Grid View

Display attractive bookmark cards with:

- Thumbnail.
- Favicon.
- Title.
- Domain.
- Tags.
- Collection.
- Quick actions.

List View

Display compact bookmark rows with:

- Favicon.
- Title.
- Description.
- Domain.
- Collection.
- Tags.
- Quick actions.

Allow switching between grid and list views.

Remember the selected layout.

Provide appropriate loading, error and empty states.

---

7. Bookmark Management

Implement full bookmark CRUD operations through Linkwarden's existing API wherever supported.

Create bookmarks

Allow users to:

- Save the current webpage.
- Edit the title before saving.
- Edit the URL where appropriate.
- Add a description.
- Select a collection.
- Assign multiple tags.
- Save the bookmark.

Retrieve page title and metadata when available.

Detect duplicate URLs and offer the user an option to open or edit the existing bookmark.

Do not silently create duplicates.

Edit bookmarks

Allow:

- Title editing.
- URL editing.
- Description editing.
- Collection changes.
- Tag changes.
- Favourite changes.
- Archive/unarchive where supported.

Delete bookmarks

Provide a confirmation dialog.

After deletion, update the interface immediately when safe.

Handle failed requests and restore the previous state where necessary.

Bookmark actions

Provide:

- Open bookmark.
- Open in new tab.
- Edit bookmark.
- Copy URL.
- Copy title.
- Add/remove favourite.
- Change collection.
- Manage tags.
- Delete bookmark.
- Archive/unarchive where supported.

---

8. Quick Save Experience

Create a polished quick-save interface.

When users click the save action:

1. Detect the active browser tab.
2. Retrieve its URL.
3. Retrieve its title.
4. Retrieve available metadata where possible.
5. Show a save interface.
6. Allow collection selection.
7. Allow multiple tag selection.
8. Allow title editing.
9. Allow description editing.
10. Save through the Linkwarden API.
11. Update the library.

Display clear success and failure feedback.

Allow saving without manually opening the full Linkwarden website.

Prevent duplicate submissions.

Do not attempt to save browser-internal URLs such as chrome:// pages.

---

9. Collections

Implement complete collection management.

Support:

- View collections.
- Create collections.
- Rename collections.
- Delete collections.
- Nested collections.
- Navigate collection hierarchy.
- Move bookmarks between collections.
- Display bookmark counts.

Use a collapsible collection tree.

Respect Linkwarden's actual collection hierarchy and permission model.

Do not invent unsupported collection features.

If collection colors, icons or descriptions are not supported by Linkwarden, treat them as local presentation preferences rather than pretending they are synchronized server data.

Provide an appropriate confirmation dialog for destructive actions.

---

10. Tags

Implement tag management.

Support:

- View all tags.
- Create tags.
- Rename tags.
- Delete tags.
- Assign multiple tags.
- Remove tags.
- Filter bookmarks by tags.
- Tag autocomplete.

Allow multiple tags on each bookmark.

Use Linkwarden's actual data model.

Provide a clean tag selector with searchable options.

---

11. Search and Filtering

Implement a fast, useful search interface.

Search should support available fields such as:

- Titles.
- URLs.
- Descriptions.
- Domains.
- Tags.
- Collections.

Use Linkwarden's server-side search functionality when available.

If server-side search is limited, implement a clearly identified client-side fallback over fetched results.

Never claim that partial client-side search searches the entire server library.

Include:

- Debounced input.
- Search loading indicator.
- Clear search action.
- Empty search state.
- Search result count.
- Search filters.
- Sorting.

Suggested filters:

- Collection.
- Tags.
- Favourites.
- Archive status.
- Date added, where supported.

Suggested sorting:

- Recently added.
- Oldest first.
- Alphabetical.
- Title.
- Other supported server-side sorting.

---

12. Bulk Operations

Allow users to select multiple bookmarks.

Provide:

- Bulk delete.
- Bulk move to collection.
- Bulk tag assignment.
- Bulk tag removal.
- Bulk favourite changes.
- Bulk archive/unarchive where supported.

Show the selected item count.

Provide a clear selection mode.

Use existing bulk API operations if available.

Otherwise, use controlled individual requests with progress feedback and partial-failure handling.

Do not silently report success when only some operations succeed.

---

13. Context Menu Integration

Integrate browser right-click menus.

Provide:

- Save this page.
- Save this link.
- Save selected text as a note, if supported.
- Save image.
- Save all tabs in current window.
- Open Linkdrop.

Use the browser ContextMenus API.

For selected text, save it as a note only if the target Linkwarden version supports the appropriate functionality.

For images, use a supported Linkwarden capability and obtain user permission before uploading content.

Handle restricted URLs gracefully.

---

14. Linkwarden API Integration

This is a critical requirement.

Before implementing the API client, inspect the current Linkwarden source code and official documentation.

References:

- https://github.com/linkwarden/linkwarden
- https://github.com/linkwarden/docs
- https://github.com/linkwarden/browser-extension
- https://docs.linkwarden.app/

The existing official extension should also be inspected for useful implementation details.

Do not assume that old API examples match the latest Linkwarden version.

API verification process

Inspect:

1. API route handlers.
2. Authentication middleware.
3. Request validation schemas.
4. Response structures.
5. Pagination.
6. Collection hierarchy.
7. Tag handling.
8. Bookmark operations.
9. User permissions.
10. Error responses.

The documented "/api/v1/" API is the initial reference.

Potential operations include:

- GET /api/v1/links
- POST /api/v1/links
- GET /api/v1/links/:id
- PUT /api/v1/links/:id
- DELETE /api/v1/links/:id
- GET /api/v1/collections
- POST /api/v1/collections
- PUT /api/v1/collections/:id
- DELETE /api/v1/collections/:id
- GET /api/v1/tags
- PUT /api/v1/tags/:id
- GET /api/v1/dashboard

These are reference routes, not guaranteed request contracts.

Verify actual HTTP methods, payloads, response schemas, pagination and permissions.

Never invent endpoints or payload structures.

API architecture

Create:

src/lib/api/
client.ts
auth.ts
links.ts
collections.ts
tags.ts
dashboard.ts
types.ts
errors.ts

All Linkwarden API requests must pass through this layer.

Never put direct API fetch calls inside UI components.

Use typed models.

Use Zod for validating important responses.

Handle:

- Unauthorized.
- Expired credentials.
- Forbidden operations.
- Missing resources.
- Rate limiting.
- Server errors.
- Network failures.
- Invalid responses.
- Unsupported features.

Provide understandable error messages.

---

15. Authentication and Server Configuration

Users must be able to connect their own Linkwarden installations.

Settings should include:

- Server URL.
- Authentication method supported by the target version.
- Connection status.
- Test connection.
- Disconnect.
- Reconnect.

Prefer API tokens where supported.

Never store plaintext passwords.

Use browser extension storage with appropriate access restrictions.

Explain the security limitations of browser extension storage.

Do not transmit credentials to third-party services.

Do not log credentials.

Do not expose tokens in error messages.

Allow custom self-hosted domains.

Normalize trailing slashes in server URLs.

Use HTTPS for remote servers.

Allow HTTP only for explicitly configured local development or trusted local environments.

Validate server URLs.

Use minimal browser host permissions.

Request optional permissions where practical.

---

16. Settings

Create a polished settings interface.

Include:

Account

- Linkwarden server URL.
- Connection status.
- Authentication.
- Test connection.
- Disconnect account.

Bookmark defaults

- Default collection.
- Default tags.
- Duplicate detection preference.
- Save behavior.

Appearance

- Light theme.
- Dark theme.
- System theme.
- Default bookmark layout.
- Grid density.
- Thumbnail visibility.

Behavior

- Automatic metadata extraction.
- Default save action.
- Search preferences.
- Cache management.

About

- Linkdrop version.
- Project repository.
- License.
- Credits.
- Documentation.

Do not expose settings that have no actual implementation.

---

17. Data Caching and Synchronization

Linkwarden remains the source of truth.

Use TanStack Query.

Implement:

- Query caching.
- Cache invalidation.
- Optimistic updates.
- Manual refresh.
- Background refresh where appropriate.
- Network error recovery.
- Clear offline indicators.

Do not create a second bookmark database.

Store only necessary UI preferences and cached application data.

Do not implement complicated offline write synchronization in the initial version.

Never overwrite newer server data with stale cached data.

---

18. Browser Background Service Worker

Implement a background service worker for:

- Context menus.
- Keyboard shortcuts.
- Browser tab events.
- Save operations initiated by browser actions.
- Background tasks where necessary.

Keep the service worker lightweight.

Do not keep unnecessary persistent processes running.

Do not rely on service workers remaining alive indefinitely.

Use appropriate message passing between the popup and background worker.

---

19. Keyboard Shortcuts

Provide shortcuts for:

- Opening Linkdrop.
- Saving the current webpage.
- Focusing search.
- Opening quick save.

Use browser-supported commands.

Provide configurable shortcuts where browser APIs permit.

Avoid conflicts with common browser shortcuts.

---

20. Performance

The extension must remain lightweight.

Requirements:

- Lazy-load thumbnails.
- Use pagination or infinite scrolling.
- Debounce search.
- Cancel obsolete requests.
- Cache favicons appropriately.
- Avoid unnecessary background tasks.
- Avoid rendering the entire bookmark library at once.
- Avoid memory leaks.
- Keep popup startup fast.
- Avoid unnecessary re-renders.

The extension should remain usable with thousands of bookmarks.

---

21. Security

Security must be considered throughout development.

Requirements:

- No plaintext passwords.
- No hardcoded API tokens.
- No third-party credential collection.
- No remote JavaScript.
- No unsafe HTML rendering.
- No arbitrary script execution.
- No unnecessarily broad permissions.
- No credentials in logs.
- Validate URLs.
- Sanitize untrusted text.
- Use a restrictive Content Security Policy.
- Handle authentication failures safely.

Never execute saved webpage HTML inside the popup.

---

22. Project Structure

Use a maintainable architecture.

Suggested structure:

src/
entrypoints/
popup/
App.tsx
index.html
background.ts
options/
App.tsx

components/
layout/
bookmarks/
collections/
tags/
search/
settings/
dialogs/
ui/

features/
library/
quick-save/
collections/
tags/
bookmark-editor/
bulk-actions/
authentication/

hooks/
useBookmarks.ts
useCollections.ts
useTags.ts
useSettings.ts

lib/
api/
storage/
browser/
validation/
utils/

types/
bookmark.ts
collection.ts
tag.ts
settings.ts

styles/
globals.css

assets/

wxt.config.ts
package.json
tsconfig.json
README.md
LICENSE
CONTRIBUTING.md
SECURITY.md
CHANGELOG.md

Adjust the structure when necessary, but keep UI, business logic, API communication and browser integration separated.

---

23. Testing

Use Vitest and Playwright.

Test:

- Authentication.
- API client.
- Bookmark creation.
- Bookmark editing.
- Bookmark deletion.
- Collection creation.
- Collection updates.
- Tag management.
- Search.
- Filtering.
- Bulk operations.
- Browser storage.
- Context menus.
- Popup behavior.
- Error handling.
- Custom server URLs.

Create mock API responses for automated unit tests.

Also test against a real Linkwarden installation.

Verify both Chromium and Firefox builds.

---

24. Documentation

Create:

README.md
LICENSE
CONTRIBUTING.md
SECURITY.md
CHANGELOG.md

README must explain:

- What Linkdrop is.
- Screenshots.
- Features.
- Requirements.
- Installation.
- Development environment.
- Building for Chrome.
- Building for Firefox.
- Connecting to Linkwarden.
- Authentication.
- Browser permissions.
- Security considerations.
- Known limitations.
- Troubleshooting.

Include working commands.

Use a genuinely open-source license, preferably AGPL-3.0, after checking compatibility with all dependencies and any reused code.

Do not copy proprietary Raindrop.io assets or source code.

---

25. Development Commands

Provide functional scripts for:

- Development mode.
- Chromium development.
- Firefox development.
- Production Chromium build.
- Production Firefox build.
- Type checking.
- Linting.
- Unit testing.
- Production validation.

All commands must work.

Do not leave broken scripts in package.json.

---

26. Development Phases

Implement in the following order.

Phase 1 — Project foundation

- Initialize WXT.
- Configure React and TypeScript.
- Configure Tailwind CSS.
- Create design system.
- Create popup layout.
- Create navigation.
- Create settings screen.
- Implement theme system.

Phase 2 — Linkwarden API integration

- Inspect actual API.
- Implement authentication.
- Implement connection testing.
- Implement API client.
- Implement bookmark endpoints.
- Implement collection endpoints.
- Implement tag endpoints.
- Implement error handling.

Phase 3 — Main bookmark experience

- Library.
- Grid view.
- List view.
- Search.
- Filters.
- Sorting.
- Collections.
- Tags.
- Favourites.
- Bookmark editing.
- Bookmark deletion.

Phase 4 — Saving and browser integration

- Quick save.
- Active tab detection.
- Metadata extraction.
- Context menus.
- Save selected links.
- Save all tabs.
- Keyboard shortcuts.

Phase 5 — Advanced functionality

- Bulk actions.
- Pagination.
- Infinite scrolling where appropriate.
- Caching.
- Optimistic updates.
- Synchronization.
- Performance improvements.

Phase 6 — Quality assurance

- Unit tests.
- Browser integration tests.
- API compatibility testing.
- Security review.
- Cross-browser builds.
- Documentation.
- Production validation.

---

27. Important Development Rules

1. Never deliver a mockup disguised as a working extension.
2. Never use fake bookmarks in production.
3. Never invent API endpoints.
4. Never modify Linkwarden's database directly.
5. Never create a separate backend.
6. Never create a duplicate full-page dashboard.
7. Never require paid external services for core functionality.
8. Never leave decorative or nonfunctional buttons.
9. Never leave essential TODO comments.
10. Never silently ignore errors.
11. Never compromise security for convenience.
12. Never stop after building the UI.
13. Never break existing functionality during improvements.
14. Never claim unsupported functionality is implemented.
15. Keep the extension independently installable.

When an API limitation prevents implementation, document it and implement the best supported alternative.

---

28. Definition of Done

Linkdrop is complete when:

- It builds successfully.
- It installs in Chrome and Firefox.
- Clicking the toolbar icon opens the popup.
- The popup provides complete bookmark management.
- It connects to a real Linkwarden installation.
- Authentication works.
- The library displays actual bookmarks.
- Search and filtering work.
- Collections work.
- Tags work.
- Bookmark CRUD works.
- Quick saving works.
- Favourite management works.
- Supported bulk operations work.
- Context menus work.
- Open Linkwarden opens the configured server.
- Theme preferences persist.
- API errors are handled correctly.
- No core feature is merely decorative.
- Tests pass.
- Documentation is complete.

---

29. Final Instructions to the Coding Agent

Start by inspecting the current Linkwarden source code, official extension implementation and API documentation.

Do not assume API compatibility based on old documentation.

First, produce:

1. A short technical implementation plan.
2. A verified API capability matrix.
3. The proposed project structure.
4. A list of any API limitations.

Then proceed with implementation.

Build a real, functional extension rather than just a prototype.

Work phase by phase.

Run tests and builds as you progress.

Fix errors instead of ignoring them.

Do not ask for confirmation after every development phase. Make reasonable technical decisions and continue.

If something genuinely cannot be implemented using Linkwarden's current API, explain the limitation instead of inventing an implementation.

The final goal: Linkdrop should provide a polished, complete Raindrop.io-like bookmark management experience inside the browser popup, while Linkwarden remains the backend and full-page web application.
