# Current working tree changes

This is a snapshot of the uncommitted changes on `Dev`, compared with `HEAD`. It describes code present in the working tree; it does not claim a Windows installer or Google sign-in was tested on a device.

## Wisp workspace

- A new Wisp overview is the default on desktop. `src/routes/+page.svelte` switches between it and the existing advanced planner, remembering the choice in `weeklytracker.workspace`.
- `WispPlanner.svelte` hosts `static/wisp/index.html` in a same-origin iframe. The new `static/wisp/` files provide its layout, themes, task interactions, translations, and icon.
- `src/lib/stores/planner/wisp.ts` maps the existing planner data to the Wisp view. Task edits, moves, completion, subtasks, tags, and list creation use the existing planner store and command bus. The Wisp tools dialog opens existing search, AI, time blocks, board, account, settings, archive, and print views.
- The Wisp view uses the existing task detail sheet for recurring tasks, events, and linked items. The detail sheet now focuses its dialog when opened.

## Branding and language

- The displayed product name, splash, title, tray menu, Tauri product name, app icons, and many translated strings change from WeekToDo or WeeklyTracker to Wisp. The Tauri identifier remains `app.weeklytracker.desktop`.
- English becomes the default locale for new preferences. The existing locale storage key remains `weektodo_locale`. Vite now splits locale bundles into separate chunks.
- README and in-repo implementation notes already contain Wisp setup and architecture guidance. Some legacy WeekToDo names still appear in product descriptions and older feature names.

## Google account and Windows builds

- The shared Google account component has Wisp branding and an `onSync` action for the Wisp tools dialog. Optional desktop OAuth still uses the system browser.
- `pnpm build:exe` now calls `scripts/windows-release.mjs` for a portable `dist/Wisp.exe`; `pnpm build:windows` also requests an NSIS installer. The script can read a Desktop OAuth client JSON from `WISP_GOOGLE_DESKTOP_JSON`, uses the portable Tauri config, and writes SHA-256 checksums. NSIS is configured for a per-user install.
- Local release builds set `VITE_WISP_LOCAL_RELEASE=true`, which disables the in-app updater. The app identifier and data location are retained for continuity with earlier builds.

## Other implementation changes

- The Rust MCP server has a Windows-specific compile adjustment around token generation, and its timeout text uses Wisp. The Google OAuth callback page also uses Wisp.
- Daily mobile reminder scheduling now imports the notification helper directly. Local repository and Google account tests have changes, and a new Wisp planner test file is present.

## Verification status

- This documentation update was based on `git status`, diffs, and reading the new Wisp and release files. No build, automated test, native installer run, or live Google sign-in was performed as part of this review.
